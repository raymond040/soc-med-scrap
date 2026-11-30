// Threads collector regression tests. Offline only: every API response is simulated.
// Passing these does not prove live access, App Review approval, recall, or triage accuracy.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {canonical,ingest,emptyState,reportData} from '../../../packages/core/src/core.mjs';
import {readJSON,atomic,parseCSV} from '../../../packages/core/src/io.mjs';
import {sourceLinks} from '../../../packages/core/src/source-links.mjs';
import {buildSearchUrl,classifyError,normalizeTimestamp,searchQuery,apiBase} from '../src/threads-api.mjs';
import {toCards,observation} from '../src/map.mjs';
import {threadsLifecycle,loadQueries,loadCollector,CORE} from '../scripts/lifecycle.mjs';
import {cycle,checkAccess,quotaStatus,recordQuota,windowFor,controlPaths} from '../scripts/collect.mjs';

const TOKEN='TEST_TOKEN_aaaaaaaaaaaaaaaaaaaaaaaa';
const tests=[];const test=(name,fn)=>tests.push([name,fn]);
const tmp=()=>fs.mkdtempSync(path.join(os.tmpdir(),'threads-pulse-'));
const policy=readJSON(CORE+'/config/policy.json');
const iso=d=>d.toISOString().replace(/\.\d{3}Z$/,'+0000');
const item=(code,text,extra={})=>({id:'1'+code.length,text,media_type:'TEXT',permalink:'https://www.threads.com/@someone_'+code.toLowerCase().slice(0,5)+'/post/'+code,timestamp:iso(new Date(Date.now()-3600000)),username:'someone',is_reply:false,is_quote_post:false,...extra});
const json=(status,body,headers={'content-type':'application/json'})=>({status,headers:{get:k=>headers[k.toLowerCase()]??null},text:async()=>JSON.stringify(body)});
function mockApi(routes){
 // routes: function(url:URL) -> response. Records every requested URL.
 const calls=[];const fetcher=async(u)=>{const url=new URL(u);calls.push(url);return routes(url);};return {fetcher,calls};
}
const fastCollector=c=>({...loadCollector(),request_gap_ms:1000,...c});
const noSleep=async()=>{};
function prepRoot(root,queries,collector){
 // Mark the current release as verified so the in-test cycle does not recursively run this suite.
 const lc=threadsLifecycle({root,queries,collector});
 atomic(root+'/control/verified-release.json',{version:'threads-api-1',release_hash:lc.releaseHash(),verified_at:new Date().toISOString(),suites:'test-harness'});
}
const filesUnder=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?filesUnder(dir+'/'+e.name):[dir+'/'+e.name]);

// ---------- identity ----------
test('Threads permalink variants resolve to one case-sensitive ID',()=>{
 const a=canonical('https://www.threads.com/@user.name/post/DAbC_12-xY?xmt=AQGz&slof=1');
 const b=canonical('https://www.threads.net/@renamed_user/post/DAbC_12-xY/media');
 const c=canonical('https://threads.net/t/DAbC_12-xY');
 assert.equal(a.id,'threads:DAbC_12-xY');assert.equal(b.id,a.id);assert.equal(c.id,a.id);
 assert.equal(a.url,'https://www.threads.com/@user.name/post/DAbC_12-xY');
 assert.notEqual(canonical('https://www.threads.com/@u/post/dabc_12-xy').id,a.id,'shortcodes are case-sensitive');
});
test('Threads identity rejects non-post pages, foreign hosts and credentials',()=>{
 for(const u of ['https://www.threads.com/@user','https://www.threads.com/search?q=shopee','https://evil.com/@u/post/ABCDE','https://u:p@www.threads.com/@u/post/ABCDE','https://www.threads.com:444/@u/post/ABCDE','javascript:alert(1)','https://www.threads.com/@bad handle/post/ABCDE'])
  assert.throws(()=>canonical(u),u);
});
test('XHS identity unchanged alongside Threads',()=>{
 assert.equal(canonical('https://www.rednote.com/explore/0123456789abcdef01234567?xsec_token=SECRET').id,'xhs:0123456789abcdef01234567');
});
test('Source links: Threads direct link is the stored permalink, search is a Threads search',()=>{
 const l=sourceLinks({id:'threads:ABCDE',url:'https://www.threads.com/@u/post/ABCDE',query:'Shopee refund'});
 assert.equal(l.direct,'https://www.threads.com/@u/post/ABCDE');assert.match(l.search,/^https:\/\/www\.threads\.com\/search\?q=Shopee%20refund$/);
});

// ---------- API request building ----------
test('Request URL carries parameters; safe URL never carries the token',()=>{
 const {url,safe}=buildSearchUrl('https://graph.threads.net/v1.0',{q:'Shopee refund',search_type:'RECENT',limit:50,since:1,until:2,fields:'id,text'},TOKEN);
 const u=new URL(url);assert.equal(u.pathname,'/v1.0/keyword_search');assert.equal(u.searchParams.get('q'),'Shopee refund');assert.equal(u.searchParams.get('access_token'),TOKEN);
 assert.ok(!safe.includes(TOKEN)&&!safe.includes('access_token'));
});
test('Request validation rejects bad hosts and parameters',()=>{
 assert.throws(()=>apiBase('https://graph.facebook.com/v1.0'));assert.throws(()=>apiBase('http://graph.threads.net/v1.0'));assert.throws(()=>apiBase('https://graph.threads.net/'));
 assert.throws(()=>buildSearchUrl('https://graph.threads.net/v1.0',{q:''}));
 assert.throws(()=>buildSearchUrl('https://graph.threads.net/v1.0',{q:'x',limit:101}));
 assert.throws(()=>buildSearchUrl('https://graph.threads.net/v1.0',{q:'x',search_type:'LATEST'}));
});
test('Error classification maps to the shared restriction categories',()=>{
 assert.equal(classifyError({status:401,body:{}}).category,'login_required');
 assert.equal(classifyError({status:400,body:{error:{code:190,type:'OAuthException'}}}).category,'login_required');
 assert.equal(classifyError({status:429,body:{}}).category,'rate_limit');
 for(const code of [4,17,32,613])assert.equal(classifyError({status:400,body:{error:{code}}}).category,'rate_limit');
 assert.equal(classifyError({status:400,body:{error:{code:10}}}).category,'access_restricted');
 assert.equal(classifyError({status:403,body:{}}).category,'access_restricted');
 assert.equal(classifyError({status:500,body:{}}).kind,'failed');
 assert.equal(classifyError({status:400,body:{error:{code:100}}}).kind,'failed');
});
test('API timestamps normalise to explicit offsets; junk is rejected',()=>{
 assert.equal(normalizeTimestamp('2026-11-29T05:42:03+0000'),'2026-11-29T05:42:03+00:00');
 assert.equal(normalizeTimestamp('2026-11-29T05:42:03Z'),'2026-11-29T05:42:03Z');
 assert.equal(normalizeTimestamp('yesterday'),null);assert.equal(normalizeTimestamp(null),null);
});

// ---------- pagination / failure behaviour ----------
test('Pagination follows cursors up to the cap and reports capped completeness',async()=>{
 const {fetcher,calls}=mockApi(u=>json(200,{data:[item('AAAA'+(u.searchParams.get('after')??'0'),'Shopee post')],paging:{cursors:{after:'c'+(Number((u.searchParams.get('after')??'c0').slice(1))+1)},next:'https://graph.threads.net/next'}}));
 const r=await searchQuery({base:'https://graph.threads.net/v1.0',token:TOKEN,params:{q:'Shopee'},maxPages:2,fetcher,sleep:noSleep});
 assert.equal(r.status,'complete_capped');assert.equal(r.pages,2);assert.equal(calls.length,2);assert.equal(calls[1].searchParams.get('after'),'c1');
 assert.ok(r.requests.every(x=>!x.url.includes(TOKEN)));
});
test('Repeated cursor stops pagination instead of looping',async()=>{
 const {fetcher,calls}=mockApi(()=>json(200,{data:[item('BBBBB','x')],paging:{cursors:{after:'same'},next:'n'}}));
 const r=await searchQuery({base:'https://graph.threads.net/v1.0',token:TOKEN,params:{q:'Shopee'},maxPages:5,fetcher,sleep:noSleep});
 assert.equal(calls.length,2);assert.equal(r.status,'complete_capped');
});
test('Rate limit on first page blocks; no retry',async()=>{
 const {fetcher,calls}=mockApi(()=>json(429,{error:{code:4,type:'OAuthException'}}));
 const r=await searchQuery({base:'https://graph.threads.net/v1.0',token:TOKEN,params:{q:'Shopee'},fetcher,sleep:noSleep});
 assert.equal(r.status,'blocked');assert.equal(r.category,'rate_limit');assert.equal(calls.length,1);
});
test('Error on page 2 keeps page 1 as partial',async()=>{
 const {fetcher}=mockApi(u=>u.searchParams.get('after')?json(500,{error:{code:2}}):json(200,{data:[item('CCCCC','Shopee late')],paging:{cursors:{after:'c1'},next:'n'}}));
 const r=await searchQuery({base:'https://graph.threads.net/v1.0',token:TOKEN,params:{q:'Shopee'},maxPages:2,fetcher,sleep:noSleep});
 assert.equal(r.status,'partial');assert.equal(r.items.length,1);
});
test('Non-JSON and malformed responses fail closed',async()=>{
 let r=await searchQuery({base:'https://graph.threads.net/v1.0',token:TOKEN,params:{q:'x'},fetcher:async()=>({status:200,headers:{get:()=>'text/html'},text:async()=>'<html>login</html>'}),sleep:noSleep});
 assert.equal(r.status,'failed');
 r=await searchQuery({base:'https://graph.threads.net/v1.0',token:TOKEN,params:{q:'x'},fetcher:async()=>json(200,{nodata:true}),sleep:noSleep});
 assert.equal(r.status,'failed');
});
test('Network timeout fails closed without retry',async()=>{
 let n=0;const fetcher=(u,{signal})=>{n++;return new Promise((_,rej)=>signal.addEventListener('abort',()=>rej(Object.assign(Error('aborted'),{name:'AbortError'}))));};
 const r=await searchQuery({base:'https://graph.threads.net/v1.0',token:TOKEN,params:{q:'x'},fetcher,timeoutMs:20,sleep:noSleep});
 assert.equal(r.status,'failed');assert.match(r.reason,/timed out/);assert.equal(n,1);
});

// ---------- mapping ----------
test('Owner posts are excluded and usernames are never stored',()=>{
 const m=toCards([item('OWN01','mine',{username:'MyBrand'}),item('PUB01','Shopee refund rejected')],{ownerUsername:'mybrand'});
 assert.equal(m.excluded_own_posts,1);assert.equal(m.cards.length,1);
 const o=observation({card:m.cards[0],raw:{observed_at:new Date().toISOString()},query:'q',url:m.cards[0].href,text:m.cards[0].text});
 assert.ok(!('username' in m.cards[0])&&!('username' in o));assert.equal(o.publication_basis,'platform_api_timestamp');assert.equal(o.likes,null);
});
test('Queries config is valid and labels are unique',()=>{
 const q=loadQueries();assert.ok(q.length>=10);assert.equal(new Set(q.map(x=>x.label)).size,q.length);
 assert.ok(q.some(x=>x.search_mode==='TAG'));
});
test('Quota ledger is rolling 24h and windows never exceed 7 days',()=>{
 const d=tmp(),f=d+'/q.json',now=Date.now();
 recordQuota(f,[{at:new Date(now-25*3600000).toISOString(),query:'old'},{at:new Date(now-3600000).toISOString(),query:'new'}],now);
 assert.equal(quotaStatus(f,10,now).used_24h,1);
 const w=windowFor({},'x',{now,lookbackHours:48,overlapHours:2});assert.equal(w.since,Math.floor((now-48*3600000)/1000));
 const w2=windowFor({x:{last_complete_observed_at:new Date(now-30*86400000).toISOString()}},'x',{now,lookbackHours:48,overlapHours:2});assert.equal(w2.since,Math.floor((now-7*86400000)/1000));
});

// ---------- full offline cycles ----------
const Q=[{label:'Shopee refund',q:'Shopee refund',search_type:'RECENT',search_mode:'KEYWORD'},{label:'Shopee scam',q:'Shopee scam',search_type:'RECENT',search_mode:'KEYWORD'},{label:'tag:shopee',q:'shopee',search_type:'RECENT',search_mode:'TAG'}];
const corpus={
 'Shopee refund':[item('REF01','Shopee refund rejected after 3 weeks, filing at TTPM tomorrow'),item('REF02','Shopee refund finally came, thanks CS!')],
 'Shopee scam':[item('SCM01','Kena tipu seller Shopee, barang tak sampai, Shopee tak bantu'),item('REF01','Shopee refund rejected after 3 weeks, filing at TTPM tomorrow')],
 'shopee':[item('TAG01','虾皮退款被拒绝，客服不处理'),item('OWN99','our promo post',{username:'tokenowner'}),item('IMG01','',{media_type:'IMAGE'})]
};
function api({blockOn}={}){return mockApi(u=>{
 if(u.pathname.endsWith('/me'))return json(200,{id:'1',username:'tokenowner'});
 const q=u.searchParams.get('q');if(blockOn===q)return json(429,{error:{code:613,type:'OAuthException'}});
 return json(200,{data:corpus[q]??[]});
});}
test('Full cycle: dedup across queries, triage, reports, quota, no token on disk',async()=>{
 const root=tmp(),collector=fastCollector({});prepRoot(root,Q,collector);
 const {fetcher,calls}=api();
 const out=await cycle({root,token:TOKEN,queries:Q,collector,fetcher,sleep:noSleep,jitter:{draw:()=>0,sleep:noSleep}});
 const s=readJSON(root+'/state.json');
 assert.deepEqual(Object.keys(s.posts).sort(),['threads:REF01','threads:REF02','threads:SCM01','threads:TAG01']);
 assert.equal(out.counts.new,4);assert.equal(out.collector.owner_posts_excluded,1);assert.equal(out.collector.results_without_text,1);
 assert.equal(out.coverage.complete,2);assert.equal(out.coverage.partial,1,'image-only result keeps tag query partial');
 assert.equal(s.posts['threads:REF01'].analysis.priority,'P1','TTPM legal complaint is P1');
 assert.ok(!s.posts['threads:REF01'].analysis.quality.includes('short_link_identity_unresolved'),'Threads shortcode is a resolved native ID');
 assert.ok(['P0','P1','P2'].includes(s.posts['threads:SCM01'].analysis.priority));
 const html=fs.readFileSync(root+'/running/dashboard.html','utf8');assert.match(html,/THREADS PULSE/);assert.doesNotMatch(html,/XHS PULSE/);
 const rows=parseCSV(fs.readFileSync(root+'/running/tracker.csv','utf8'));assert.equal(rows.length,4);
 assert.match(fs.readFileSync(root+'/running/digest.md','utf8'),/not a Threads coverage measurement/);
 assert.equal(quotaStatus(controlPaths(root).quota,1000).used_24h,3,'three non-empty searches counted');
 for(const f of filesUnder(root))assert.ok(!fs.readFileSync(f,'utf8').includes(TOKEN),'token leaked into '+f);
 for(const f of filesUnder(root))assert.ok(!fs.readFileSync(f,'utf8').includes('"username"'),'username stored in '+f);
 assert.ok(calls.filter(u=>u.pathname.endsWith('keyword_search')).every(u=>u.searchParams.get('since')&&u.searchParams.get('until')));
 assert.deepEqual(out.warnings,[]);
});
test('Second cycle: same posts are unchanged repeats, not fresh highlights',async()=>{
 const root=tmp(),collector=fastCollector({});prepRoot(root,Q,collector);
 await cycle({root,token:TOKEN,queries:Q,collector,fetcher:api().fetcher,sleep:noSleep,jitter:{draw:()=>0,sleep:noSleep}});
 await new Promise(r=>setTimeout(r,5));
 const out=await cycle({root,token:TOKEN,queries:Q,collector,fetcher:api().fetcher,sleep:noSleep,jitter:{draw:()=>0,sleep:noSleep}});
 assert.equal(out.counts.new,0);assert.equal(out.counts.unchanged_repeats,4);assert.equal(out.master_posts,4);
});
test('Edited post text is a material change on the next cycle',async()=>{
 const root=tmp(),collector=fastCollector({}),q1=[Q[0]];prepRoot(root,q1,collector);
 await cycle({root,token:TOKEN,queries:q1,collector,fetcher:api().fetcher,sleep:noSleep,jitter:{draw:()=>0,sleep:noSleep}});
 const edited=mockApi(u=>u.pathname.endsWith('/me')?json(200,{username:'tokenowner'}):json(200,{data:[item('REF01','Shopee refund rejected, now going to TTPM and the press'),corpus['Shopee refund'][1]]}));
 const out=await cycle({root,token:TOKEN,queries:q1,collector,fetcher:edited.fetcher,sleep:noSleep,jitter:{draw:()=>0,sleep:noSleep}});
 assert.equal(out.counts.materially_changed,1);
});
test('Restriction mid-run: gate pauses, remaining queries stay pending, next cycle refuses',async()=>{
 const root=tmp(),collector=fastCollector({});prepRoot(root,Q,collector);
 const out=await cycle({root,token:TOKEN,queries:Q,collector,fetcher:api({blockOn:'Shopee scam'}).fetcher,sleep:noSleep,jitter:{draw:()=>0,sleep:noSleep}});
 assert.equal(out.coverage.complete,1);assert.equal(out.coverage.blocked,1);assert.equal(out.coverage.pending,1);
 const gate=readJSON(controlPaths(root).gate);assert.equal(gate.paused,true);assert.equal(gate.reason,'rate_limit');
 assert.ok(out.warnings.some(w=>/Stopped early/.test(w)));
 await assert.rejects(()=>cycle({root,token:TOKEN,queries:Q,collector,fetcher:api().fetcher,sleep:noSleep,jitter:{draw:()=>0,sleep:noSleep}}),/gate is paused/);
});
test('Expired token at start blocks before any search',async()=>{
 const root=tmp(),collector=fastCollector({});prepRoot(root,Q,collector);
 const {fetcher,calls}=mockApi(()=>json(400,{error:{code:190,type:'OAuthException'}}));
 await assert.rejects(()=>cycle({root,token:TOKEN,queries:Q,collector,fetcher,sleep:noSleep,jitter:{draw:()=>0,sleep:noSleep}}),/login_required/);
 assert.equal(calls.filter(u=>u.pathname.endsWith('keyword_search')).length,0);assert.equal(readJSON(controlPaths(root).gate).reason,'login_required');
});
test('Unapproved app (only own posts returned) raises a clear warning and ingests nothing',async()=>{
 const root=tmp(),collector=fastCollector({}),q1=[Q[0]];prepRoot(root,q1,collector);
 const {fetcher}=mockApi(u=>u.pathname.endsWith('/me')?json(200,{username:'tokenowner'}):json(200,{data:[item('OWN01','my post',{username:'tokenowner'})]}));
 const out=await cycle({root,token:TOKEN,queries:q1,collector,fetcher,sleep:noSleep,jitter:{draw:()=>0,sleep:noSleep}});
 assert.equal(out.master_posts,0);assert.ok(out.warnings.some(w=>/threads_keyword_search/.test(w)));
});
test('Quota guard refuses a cycle that could exceed the budget',async()=>{
 const root=tmp(),collector=fastCollector({daily_query_budget:5});prepRoot(root,Q,collector);
 await assert.rejects(()=>cycle({root,token:TOKEN,queries:Q,collector,fetcher:api().fetcher,sleep:noSleep,jitter:{draw:()=>0,sleep:noSleep}}),/Quota guard/);
});
test('Fixed pacing: one gap between every API call, never randomised',async()=>{
 const root=tmp(),collector=fastCollector({request_gap_ms:1500});prepRoot(root,Q,collector);const waits=[];
 await cycle({root,token:TOKEN,queries:Q,collector,fetcher:api().fetcher,sleep:async ms=>{waits.push(ms);},jitter:{draw:()=>0,sleep:noSleep}});
 assert.equal(waits.length,Q.length-1);assert.ok(waits.every(w=>w===1500));
});
test('check-access reports the account without searching',async()=>{
 const {fetcher,calls}=mockApi(()=>json(200,{id:'1',username:'tokenowner'}));
 const r=await checkAccess({token:TOKEN,collector:loadCollector(),fetcher});
 assert.equal(r.ok,true);assert.equal(r.username,'tokenowner');assert.equal(calls.length,1);assert.ok(calls[0].pathname.endsWith('/me'));
});

let passed=0;
for(const [name,fn] of tests){try{await fn();passed++;console.log('PASS '+name);}catch(e){console.error('FAIL '+name+'\n'+(e.stack??e));process.exitCode=1;}}
console.log(`${passed}/${tests.length} threads tests passed (offline, simulated API responses; not live Threads validation)`);
