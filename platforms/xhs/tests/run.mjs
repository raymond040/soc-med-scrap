import {handlingRecommendation} from '../src/handling.mjs';
import {englishText,publicationView,compactPublication} from '../src/presentation.mjs';
import {parsePublicationLabel} from '../src/capture-fields.mjs';
import {socialSummary,publicationDay,renderSocialSummary} from '../src/social-summary.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
import {canonical,count,timestamp,normalizeRecord,analyze,emptyState,ingest,coverage,updateWorkflow,reportData,hash} from '../src/core.mjs';
import {parseCSV,csv,locked,atomic,readJSON,loadBatch} from '../src/io.mjs';
import {writeReport,sourceLinks} from '../src/report.mjs';
import {fetchFeed} from '../src/feed.mjs';
import {enrich} from '../src/ai.mjs';
import {main} from '../src/cli.mjs';
import {saveIssue} from '../src/issues.mjs';
import {buildQueries} from '../scripts/build-queries.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const policy=readJSON(root+'/config/policy.json');const now='2026-11-17T08:00:00.000Z';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pulse-test-'));
const tests=[];const test=(name,fn)=>tests.push([name,fn]);
const raw=(i=1,text='Shopee Malaysia refund rejected',extra={})=>({url:'https://www.xiaohongshu.com/explore/'+i.toString(16).padStart(24,'0'),text,observed_at:now,likes:10,comments:1,...extra});
const record=(text,extra={})=>normalizeRecord(raw(1,text,extra),now);
const score=(text,extra={})=>analyze(record(text,extra),policy);
const response=(body,status=200,type='application/json')=>({ok:status>=200&&status<300,status,headers:{get:()=>type},text:async()=>JSON.stringify(body)});
test('canonical note identity ignores signed query and aliases',()=>{assert.deepEqual(canonical('https://www.rednote.com/search_result/68eb535b0000000007039013?xsec_token=SECRET'),canonical('https://www.xiaohongshu.com/explore/68eb535b0000000007039013'));assert(!JSON.stringify(canonical('https://www.rednote.com/search_result/68eb535b0000000007039013?xsec_token=SECRET')).includes('SECRET'));});
test('canonical rejects foreign host, credentials, non-note and JS URL',()=>{for(const u of ['https://evil.example/explore/68eb535b0000000007039013','javascript:alert(1)','https://user:pass@www.xiaohongshu.com/explore/68eb535b0000000007039013','https://www.xiaohongshu.com/search_result?keyword=x'])assert.throws(()=>canonical(u));});
test('short links explicitly remain unresolved, no network calls',()=>assert.equal(canonical('https://xhslink.com/a/123').identity_quality,'unresolved_short_link'));
test('Chinese/English compact counts parse and unknown stays null',()=>{assert.equal(count('1.2万'),12000);assert.equal(count('1.5k+'),1500);assert.equal(count('1,234'),1234);assert.equal(count('赞'),null);assert.equal(count(''),null);assert.equal(count(-1),null);assert.equal(count('0'),0);});
test('strict timestamps preserve precision and reject relative/day-only/rolled dates',()=>{assert.equal(timestamp('2026-11-17'),null);assert.equal(timestamp('5d ago'),null);assert.equal(timestamp('2026-02-30T00:00:00Z'),null);assert.equal(timestamp('2026-11-17T24:00:00Z'),null);assert.equal(timestamp('2026-11-17T16:00:00+08:00'),now);});
test('no publication timestamp inferred from note ID',()=>{const r=record('Shopee Malaysia complaint');assert.equal(r.published_at_exact,null);});
test('historical data with no collector timestamp is marked as import',()=>{const r=normalizeRecord({...raw(),observed_at:null},now);assert.equal(r.observation_basis,'import_timestamp_not_historical_detection');});
test('future observation blocked',()=>assert.throws(()=>normalizeRecord(raw(1,'test',{observed_at:'2030-01-01T00:00:00Z'}),now)));
test('Chinese complaint triaged',()=>assert.equal(score('虾皮马来西亚退款被拒绝，包裹不见了').priority,'P2'));
test('Malay complaint triaged',()=>assert.equal(score('Shopee Malaysia barang hilang, aduan ditolak').priority,'P2'));
test('tribunal complaint low engagement gets P1',()=>assert.equal(score('Shopee Malaysia refund rejected. TTPM filed.',{likes:0,comments:0}).priority,'P1'));
test('Dyson/Forrest pattern not silenced by refund paid',()=>{const a=score('Shopee Malaysia wrong item received for Dyson return. Refund rejected. KPDN and TTPM. Refund finally paid.');assert.equal(a.priority,'P1');assert.equal(a.operational_topic,'return_refund');assert(a.next_action.includes('refund and communication separately'));});
test('safety allegation P0 independent of reach',()=>assert.equal(score('Shopee MY complaint: product caught fire',{likes:0}).priority,'P0'));
test('promotional high engagement not automatically P1',()=>assert.equal(score('ShopeeMY affiliate voucher discount!',{likes:9999,comments:999}).priority,'P3'));
test('mixed promotional + legal complaint never suppressed',()=>assert.equal(score('Shopee Malaysia voucher promo but refund rejected TTPM').priority,'P1'));
test('unknown market not assumed MY',()=>assert.equal(score('Shopee refund rejected').market,'unknown'));
test('SG marker routed for market validation, not discarded',()=>assert.equal(score('Shopee Singapore refund rejected').market,'SG'));
test('image OCR text participates in risk rules',()=>assert.equal(score('Shopee Malaysia',{ocr_text:'TTPM tribunal refund rejected'}).priority,'P1'));
test('missing all text fails closed',()=>assert.throws(()=>normalizeRecord(raw(1,''),now)));
test('batch validation is atomic before changing state',()=>{const s=emptyState();assert.throws(()=>ingest(s,[raw(),{url:'https://bad.example',text:'x'}],policy,{now}));assert.equal(Object.keys(s.posts).length,0);});
test('backfill scores without alert flood or live SLA',()=>{const s=emptyState();ingest(s,[raw(1,'Shopee MY TTPM refund rejected')],policy,{now,mode:'backfill'});assert.equal(Object.keys(s.alerts).length,0);assert.equal(Object.values(s.posts)[0].workflow.due_at,null);});
test('repeat identical live batch is idempotent and alert not duplicated',()=>{const s=emptyState();const batch=[raw(1,'Shopee MY TTPM refund rejected')];ingest(s,batch,policy,{now});const r=ingest(s,batch,policy,{now});assert.equal(r.created,0);assert.equal(r.duplicates,1);assert.equal(Object.keys(s.alerts).length,1);});
test('cross-domain duplicates one note not two',()=>{const s=emptyState();const a=raw();const b={...a,url:a.url.replace('www.xiaohongshu.com/explore','www.rednote.com/search_result')+'?xsec_token=secret'};ingest(s,[a,b],policy,{now});assert.equal(Object.keys(s.posts).length,1);});
test('higher risk content generates escalation draft and shortens SLA',()=>{const s=emptyState();ingest(s,[raw()],policy,{now});const id=Object.keys(s.posts)[0],oldDue=s.posts[id].workflow.due_at;ingest(s,[raw(1,'Shopee MY TTPM refund rejected',{observed_at:'2026-11-17T09:00:00Z'})],policy,{now:'2026-11-17T09:00:00Z'});assert.equal(Object.keys(s.alerts).length,1);assert(s.posts[id].workflow.due_at<oldDue);});
test('engagement growth computed only from comparable timestamped observations',()=>{const s=emptyState();ingest(s,[raw()],policy,{now});ingest(s,[raw(1,undefined,{likes:510,observed_at:'2026-11-17T09:00:00Z'})],policy,{now:'2026-11-17T09:00:00Z'});assert.equal(Object.values(s.posts)[0].analysis.likes_growth_per_hour,500);assert.equal(Object.values(s.posts)[0].analysis.priority,'P1');});
test('out-of-order older batch cannot overwrite fresh note',()=>{const s=emptyState();ingest(s,[raw(1,'Shopee MY TTPM')],policy,{now});ingest(s,[raw(1,'Shopee MY promo',{observed_at:'2026-11-16T08:00:00Z'})],policy,{now});assert.equal(Object.values(s.posts)[0].analysis.priority,'P1');});
test('coverage zero without explicit confirmation fails',()=>assert.throws(()=>coverage(emptyState(),{at:now,query:'Shopee MY',operator:'A',account_label:'B',status:'completed',visible_results:0})));
test('coverage blocked, partial, completed separately counted and deduped',()=>{const s=emptyState(),c={at:now,query:'Shopee MY',operator:'A',account_label:'B',status:'blocked',visible_results:0};coverage(s,c);coverage(s,c);assert.equal(s.coverage.length,1);assert.equal(reportData(s,policy,now).coverage.blocked_or_partial,1);});
test('closure requires owner and evidence',()=>{const s=emptyState();ingest(s,[raw()],policy,{now});assert.throws(()=>updateWorkflow(s,Object.keys(s.posts)[0],{status:'closed'},now));});
test('workflow acknowledgment audit and closure are retained on reingest',()=>{const s=emptyState();ingest(s,[raw()],policy,{now});const id=Object.keys(s.posts)[0];updateWorkflow(s,id,{status:'acknowledged',owner:'RR-duty'},now);assert.equal(s.posts[id].workflow.acknowledged_at,now);updateWorkflow(s,id,{status:'closed',closure_evidence:'Validated root cause and communication; closure approved by owner'},now);ingest(s,[raw()],policy,{now});assert.equal(s.posts[id].workflow.status,'closed');assert.equal(s.audit.length,2);});
test('new risk content reopens closed note',()=>{const s=emptyState();ingest(s,[raw()],policy,{now});const id=Object.keys(s.posts)[0];updateWorkflow(s,id,{status:'closed',owner:'RR',closure_evidence:'Reviewed'},now);ingest(s,[raw(1,'Shopee MY refund rejected TTPM',{observed_at:'2026-11-17T09:00:00Z'})],policy,{now:'2026-11-17T09:00:00Z'});assert.equal(s.posts[id].workflow.status,'reopened');});
test('CSV multiline escaped quotes and BOM round trip',()=>{const rows=parseCSV('\uFEFFurl,text\r\n"u","line1\nline2, ""quoted"""\r\n');assert.equal(rows[0].text,'line1\nline2, "quoted"');assert.throws(()=>parseCSV('a,a\n1,2'));assert.throws(()=>parseCSV('a,b\n"x'));});
test('CSV export prevents formula injection',()=>assert(csv([['=HYPERLINK("evil")','@SUM(A1)','normal']]).includes("'=HYPERLINK")));
test('state lock prevents concurrent mutation',()=>{const f=dir+'/locked.json';assert.throws(()=>locked(f,()=>locked(f,()=>{})));assert(!fs.existsSync(f+'.lock'));});
test('dashboard escapes injected markup and has no remote scripts',()=>{const s=emptyState();ingest(s,[raw(1,'Shopee MY refund rejected <script>alert(1)</script>')],policy,{now});writeReport(reportData(s,policy,now),dir+'/report');const html=fs.readFileSync(dir+'/report/dashboard.html','utf8');assert(!html.includes('<script>alert(1)</script>'));assert(html.includes('&lt;script&gt;'));assert(!/<script[^>]+src=/.test(html));});
test('backfill does not create emerging-issue spike',()=>{const s=emptyState();ingest(s,Array.from({length:6},(_,i)=>raw(i+1)),policy,{now,mode:'backfill'});assert(reportData(s,policy,now).themes.every(x=>!x.emerging_signal));});
test('distinct live observed notes create topic candidate not proven incident',()=>{const s=emptyState();ingest(s,Array.from({length:6},(_,i)=>raw(i+1)),policy,{now});assert(reportData(s,policy,now).themes.some(x=>x.emerging_signal));});
test('approved feed gate and direct XHS endpoints refused',async()=>{await assert.rejects(()=>fetchFeed('https://provider.example'));await assert.rejects(()=>fetchFeed('https://www.xiaohongshu.com/api',{approved:true}));});
test('bounded feed pagination completes every page',async()=>{let n=0;const b=await fetchFeed('https://provider.example/export',{approved:true,fetcher:async()=>response({records:[raw(++n)],next_cursor:n===1?'two':null})});assert.equal(b.records.length,2);assert.equal(b.pages,2);});
test('feed repeated cursor and partial cap fail without partial result',async()=>{await assert.rejects(()=>fetchFeed('https://provider.example/export',{approved:true,fetcher:async()=>response({records:[],next_cursor:'same'})}));await assert.rejects(()=>fetchFeed('https://provider.example/export',{approved:true,maxPages:1,fetcher:async()=>response({records:[],next_cursor:'next'})}));});
test('feed transport HTML and business errors not treated as empty success',async()=>{for(const fetcher of [async()=>response({},403),async()=>response({},200,'text/html'),async()=>response({success:false,records:[]})])await assert.rejects(()=>fetchFeed('https://provider.example',{approved:true,fetcher}));});
test('AI egress off by default',async()=>await assert.rejects(()=>enrich([],{})));
test('AI unsupported evidence and priority downgrade guarded',async()=>{const r=record('Shopee MY TTPM refund rejected'),p={id:r.id,latest:r,analysis:analyze(r,policy)};
 const make=quote=>async()=>response({choices:[{message:{content:JSON.stringify({items:[{id:r.id,priority:'P3',summary:'Alleged refund issue',evidence_quotes:[quote],next_action:'Human review'}]})}}]});
 const opts={endpoint:'https://ai.example/chat/completions',model:'approved-model',token:'test-only',allowEgress:true};
 await assert.rejects(()=>enrich([p],{...opts,fetcher:make('fabricated evidence')}));
 const result=await enrich([p],{...opts,fetcher:make('TTPM')});assert.equal(result[0].priority,'P1');
});
test('capture selected-text mode exports note only without private state',()=>{const source=fs.readFileSync(root+'/extension/capture.js','utf8');const ctx={location:{hostname:'www.xiaohongshu.com',href:raw().url},document:{querySelectorAll:()=>[]},getSelection:()=> 'Shopee MY refund rejected',getComputedStyle:()=>({}),innerHeight:800,innerWidth:1000,URL,Date};vm.createContext(ctx);const b=vm.runInContext(source+'\npulseCapture("selection")',ctx);assert.equal(b.records.length,1);assert.equal(b.records[0].capture_scope,'user_selected_text_only');});
test('capture zero visible notes fails closed',()=>{const source=fs.readFileSync(root+'/extension/capture.js','utf8');const ctx={location:{hostname:'www.xiaohongshu.com',href:raw().url},document:{querySelectorAll:()=>[]},URL,Date};vm.createContext(ctx);assert.throws(()=>vm.runInContext(source+'\npulseCapture("cards")',ctx));});
test('CLI actual ingest/report/readback without spawning native programs',async()=>{
 const input=dir+'/input.json';atomic(input,{records:[raw(1,'Shopee MY TTPM refund rejected')]});
 const s=dir+'/cli-state.json',out=dir+'/cli-report';await main(['ingest','--input',input,'--state',s,'--out',out,'--mode','live','--now',now]);
 assert.equal(Object.keys(readJSON(s).posts).length,1);assert(fs.existsSync(out+'/dashboard.html'));await main(['ingest','--input',input,'--state',s,'--out',out,'--mode','live','--now',now]);assert.equal(Object.keys(readJSON(s).alerts).length,1);
 await main(['alerts','--state',s,'--out',dir+'/outbox.json']);assert.equal(readJSON(dir+'/outbox.json').alerts[0].delivery,'not_sent');
});
test('Sheets response adapter chooses XHS, preserves original headers',()=>{const file=dir+'/sheet.json';atomic(file,{valueRanges:[{range:"'FB Output'!A1:C2",values:[['wrong']]},{range:"'XHS Output'!A1:M2",values:[['Post Link','Post Content (Ori)'],[raw().url,'虾皮退款']]}]});const b=loadBatch(file);assert.equal(b.records[0]['Post Content (Ori)'],'虾皮退款');});

test('safety idioms and translated exaggerations do not become P0',()=>{for(const t of ['Shopee MY scared me to death: parcel lost','Shopee MY adding insult to injury with higher fees','Shopee MY founder died midway (metaphor) account frozen'])assert.notEqual(score(t).priority,'P0');});
test('real injury and privacy evidence still trigger P0',()=>{assert.equal(score('Shopee MY charger caught fire and I was injured').priority,'P0');assert.equal(score('Shopee MY complaint data breach leaked addresses').priority,'P0');});
test('issue register requires owner, human case links, and outcome evidence',()=>{const s=emptyState();ingest(s,[raw()],policy,{now});const i={id:'RR-001',topic:'return_refund',problem_statement:'Return parcel mismatch',owner:'RR lead',status:'investigating',post_ids:Object.keys(s.posts),evidence_refs:[]};saveIssue(s,i,now);assert.throws(()=>saveIssue(s,{id:i.id,status:'closed'},now));const updated=saveIssue(s,{id:i.id,status:'monitoring',confirmed_root_cause:'Test confirmed cause',permanent_fix:'Test change',fix_deployed_at:now},now);assert.equal(updated.review_4w_at,'2026-12-15T08:00:00.000Z');assert.equal(updated.review_8w_at,'2027-01-12T08:00:00.000Z');});
test('known issue topic is labelled known rather than a novel root cause',()=>{const s=emptyState();ingest(s,Array.from({length:6},(_,i)=>raw(i+1)),policy,{now});saveIssue(s,{id:'RR-002',topic:'return_refund',problem_statement:'Refund handling review',owner:'RR lead',status:'investigating',post_ids:[],evidence_refs:[]},now);assert.equal(reportData(s,policy,now).themes[0].emerging_signal,false);});
test('source-health warning is not cleared by historical backfill',()=>{const s=emptyState();ingest(s,[raw()],policy,{now,mode:'backfill'});assert.equal(reportData(s,policy,now).source_health.ingestion_stale,true);});


test('unchanged backfill rows remain baseline when later polled live',()=>{const s=emptyState();ingest(s,[raw(1,'Shopee MY TTPM refund rejected')],policy,{now,mode:'backfill'});ingest(s,[raw(1,'Shopee MY TTPM refund rejected',{observed_at:'2026-11-17T09:00:00Z'})],policy,{now:'2026-11-17T09:00:00Z',mode:'live'});const p=Object.values(s.posts)[0];assert.equal(p.mode,'backfill');assert.equal(p.workflow.due_at,null);assert.equal(Object.keys(s.alerts).length,0);});
test('flat observations refresh growth baseline before sudden spike',()=>{const s=emptyState();ingest(s,[raw()],policy,{now});ingest(s,[raw(1,undefined,{observed_at:'2026-11-17T09:00:00Z'})],policy,{now:'2026-11-17T09:00:00Z'});ingest(s,[raw(1,undefined,{observed_at:'2026-11-17T10:00:00Z',likes:510})],policy,{now:'2026-11-17T10:00:00Z'});assert.equal(Object.values(s.posts)[0].analysis.likes_growth_per_hour,500);});

test('non-MY content is retained with explicit handoff caveat',()=>assert(score('Shopee Singapore refund rejected').quality.includes('out_of_MY_scope_confirm_market_handoff')));
test('future deployment and pre-deployment outcome checks cannot verify a fix',()=>{const s=emptyState();const i={id:'RR-003',topic:'return_refund',problem_statement:'Test issue',owner:'RR lead',status:'monitoring',post_ids:[],evidence_refs:['evidence'],confirmed_root_cause:'test',permanent_fix:'test',fix_deployed_at:'2030-01-01T00:00:00Z'};assert.throws(()=>saveIssue(s,i,now));assert.throws(()=>saveIssue(s,{...i,fix_deployed_at:now,followups:[{at:'2026-11-16T00:00:00Z',result:'test',evidence_ref:'test'}]},now));});

const taxonomy=readJSON(root+'/config/issue-taxonomy.json'),queryBank=readJSON(root+'/config/queries.json');
test('expanded bank includes standalone brands and all English/Chinese issue phrases with Shopee',()=>{for(const brand of taxonomy.brand_forms)assert(queryBank.some(q=>q.query===brand));for(const c of taxonomy.categories)for(const lang of ['en','ms','zh_hans','zh_hant'])for(const term of c[lang])assert(queryBank.some(q=>q.query===`Shopee ${term}`),`Missing ${c.id}: ${term}`);});
test('expanded queries and identifiers are unique with no blank searches',()=>{assert.equal(new Set(queryBank.map(q=>q.id)).size,queryBank.length);assert.equal(new Set(queryBank.map(q=>q.query.normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase())).size,queryBank.length);assert(queryBank.every(q=>q.query.trim()&&q.category&&q.language&&q.lane));});
test('query generator reproducibly retains existing local query references',()=>{const legacy=queryBank.filter(q=>q.category==='legacy_local'||q.legacy_id).map(q=>({...q,id:q.legacy_id??q.id}));assert.deepEqual(buildQueries(taxonomy,legacy),queryBank);assert.equal(queryBank.filter(q=>q.legacy_id).length,32);});
test('CLI plan exports all candidates and their category without executing searches',async()=>{const out=dir+'/expanded-plan';await main(['plan','--out',out]);const rows=parseCSV(fs.readFileSync(out+'/search-matrix.csv','utf8'));assert.equal(rows.length,queryBank.length);assert(rows.some(r=>r['Search text (space-separated, not Boolean API syntax)']==='Shopee 退款'));assert(rows.every(r=>r.Category));assert.equal(readJSON(out+'/search-matrix.json').length,queryBank.length);});


test('all 15 requested exact phrases lead the plan in user order',()=>{assert.equal(taxonomy.priority_queries.length,15);assert.deepEqual(queryBank.slice(0,15).map(q=>q.query),taxonomy.priority_queries.map(s=>s.exact));});
test('every requested seed has Malay and simplified/traditional Chinese variants',()=>{for(const seed of taxonomy.priority_queries)for(const language of ['ms','zh_hans','zh_hant']){assert(seed[language].length);for(const query of seed[language])assert(queryBank.some(q=>q.query===query),`Missing ${query}`);}});
test('full search bank is English first, then Malay, then Chinese',()=>{const order=['en','ms','zh_hans','zh_hant'];let last=-1;for(const q of queryBank){const rank=order.indexOf(q.language);assert(rank>=last&&rank>=0,`Out of order: ${q.query}`);last=rank;}assert(taxonomy.categories.every(c=>c.ms.length>=3));});
test('RedNote localized discovery URLs deduplicate to XHS note identity',()=>{const id='68eb535b0000000007039013';for(const prefix of ['','en/','zh/'])assert.equal(canonical(`https://www.rednote.com/${prefix}discovery/item/${id}?ignored=1`).id,canonical(`https://www.xiaohongshu.com/explore/${id}`).id);});


test('approved feed applies bounded pauses between pages only',async()=>{const waits=[];let calls=0;const result=await fetchFeed('https://provider.example/export',{approved:true,random:()=>0.5,sleep:async ms=>waits.push(ms),fetcher:async()=>response({records:[],next_cursor:++calls<3?String(calls):null})});assert.equal(result.pages,3);assert.deepEqual(waits,[3500,3500]);});
test('feed pacing rejects unsafe bounds before network',async()=>{let calls=0;for(const options of [{minPauseMs:0},{maxPauseMs:1000},{maxPages:21}])await assert.rejects(()=>fetchFeed('https://provider.example/export',{approved:true,...options,fetcher:async()=>{calls++;return response({records:[]});}}));assert.equal(calls,0);});
test('authentication/access/rate-limit failures stop after one request with no retries',async()=>{for(const status of [401,403,429]){let calls=0;await assert.rejects(()=>fetchFeed('https://provider.example/export',{approved:true,fetcher:async()=>{calls++;return response({},status);}}),e=>e.status===status&&e.action.startsWith('stop_'));assert.equal(calls,1);}});
test('429 exposes provider Retry-After for operator review without retrying',async()=>{await assert.rejects(()=>fetchFeed('https://provider.example/export',{approved:true,fetcher:async()=>({ok:false,status:429,headers:{get:k=>k==='retry-after'?'120':null}})}),e=>e.retry_after_seconds===120&&e.action==='stop_and_respect_provider_cooldown');});

test('RedNote title capture uses encoded same-platform search and unverified direct link',()=>{
 const r=record('投诉KPDN ezadu <test>',{source:'rednote_browser_first_batch',capture_scope:'first_batch_card_title_only',query:'Shopee complaint'});
 const links=sourceLinks(r);assert.equal(links.search,'https://www.rednote.com/search_result?keyword='+encodeURIComponent(r.text));assert(links.direct.startsWith('https://www.rednote.com/explore/'));assert(!links.search.includes('xsec_token'));
 const s=emptyState();ingest(s,[raw(1,r.text,{source:r.source,capture_scope:r.capture_scope,query:r.query})],policy,{now});writeReport(reportData(s,policy,now),dir+'/links');const html=fs.readFileSync(dir+'/links/dashboard.html','utf8');assert(html.includes('Find on RedNote'));assert(html.includes('Direct note (unverified)'));assert(html.includes('&lt;test&gt;'));assert(!html.includes('Open source ↗'));
 const rows=parseCSV(fs.readFileSync(dir+'/links/tracker.csv','utf8'));assert.equal(rows[0]['Find on platform (search fallback)'],links.search);assert.equal(rows[0]['Canonical reference URL (not verified)'],r.url);
});
test('body imports prefer original query while untrusted URLs cannot become links',()=>{
 const links=sourceLinks({text:'Long body',query:'Shopee refund & return',source:'sheet',url:'javascript:alert(1)'});assert.equal(links.search,'https://www.xiaohongshu.com/search_result?keyword=Shopee%20refund%20%26%20return');assert.equal(links.direct,null);
});

test('social summary counts inclusive 20-like threshold and explicit actions without inventing statuses',()=>{
 const state=emptyState();ingest(state,[raw(1,'Shopee MY refund',{likes:20,legacy_l1:'return / refund',legacy_l2:'Unfair judgement',legacy_action:'Actioned - Commented by CCS'}),raw(2,'Shopee MY refund',{likes:19}),raw(3,'Shopee MY TTPM',{likes:null}),raw(4,'Shopee MY delivery',{likes:40,legacy_action:'Actioned - Escalated to SME'})],policy,{now});
 const s=socialSummary(Object.values(state.posts),now);assert.equal(s.viral_count,2);assert.equal(s.likes_unknown,1);assert.equal(s.topics.reduce((n,g)=>n+g.ccs,0),1);assert.equal(s.topics.reduce((n,g)=>n+g.sme,0),1);assert.equal(s.topics.reduce((n,g)=>n+g.no_action,0),0);
});
test('social summary uses publication day in MYT not observation date, and rejects invalid dates',()=>{
 const state=emptyState();ingest(state,[raw(1,'Shopee MY refund',{published_at:'2026-11-16'}),raw(2,'Shopee MY refund',{published_at:'2026-11-15T18:00:00Z'}),raw(3,'Shopee MY refund'),raw(4,'Shopee MY refund',{published_at:'2026-11-15'}),raw(5,'Shopee MY refund',{published_at:'2026-02-30'})],policy,{now});
 const s=socialSummary(Object.values(state.posts),now);assert.equal(s.today,'2026-11-17');assert.equal(s.yesterday,'2026-11-16');assert.equal(s.new_count,2);assert.equal(s.publication_dates_unknown,2);assert.equal(publicationDay({published_at:'2026-02-30'}),null);
});
test('social summary empty data shows unknowns and renders before detailed queue without copying screenshot totals',()=>{
 const state=emptyState();ingest(state,[raw(1,'Shopee MY <img src=x>',{likes:null})],policy,{now});const data=reportData(state,policy,now);writeReport(data,dir+'/social');const html=fs.readFileSync(dir+'/social/dashboard.html','utf8');assert(html.indexOf('id="social-listening-summary"')<html.indexOf('<h2>Cumulative review queue'));assert(html.includes('unknown: 1'));assert(html.includes('Unknown likes are not treated as zero'));assert(!html.includes('230 posts in total'));assert.equal(readJSON(dir+'/social/summary.json').social_summary.likes_unknown,1);
});
test('new-post bilingual table escapes source content and leaves absent actions unknown',()=>{
 const state=emptyState();ingest(state,[raw(1,'Shopee MY <script>oops</script>',{published_at:'2026-11-17',translation:'refund & complaint'})],policy,{now});const html=renderSocialSummary(socialSummary(Object.values(state.posts),now));assert(html.includes('&lt;script&gt;'));assert(html.includes('refund &amp; complaint'));assert(html.includes('Unrecorded / unrecognised'));assert(!html.includes('<script>oops'));
});

test('visible publication labels preserve missing year and approximate time without invented timestamps',()=>{
 const a=parsePublicationLabel('03-08',now,{offsetMinutes:480});assert.equal(a.published_at,null);assert.equal(a.publication_precision,'month_day_year_unknown');
 const b=parsePublicationLabel('40分钟前',now,{offsetMinutes:480});assert.equal(b.published_at,null);assert.equal(b.publication_precision,'estimated_minute');assert.equal(b.publication_estimate_day,'2026-11-17');assert.equal(parsePublicationLabel('2026-02-30',now).published_at,null);
});
test('yesterday clock labels resolve only calendar day with explicit verified browser offset',()=>{
 const r=parsePublicationLabel('昨天 16:14',now,{offsetMinutes:480});assert.equal(r.published_at,'2026-11-16');assert.equal(r.published_label,'昨天 16:14');assert.equal(r.publication_precision,'calendar_day_with_displayed_clock');assert.equal(parsePublicationLabel('昨天 16:14',now).published_at,null);
});
test('publication metadata refresh is not dropped as duplicate when likes/text stay same',()=>{
 const state=emptyState();ingest(state,[raw()],policy,{now});ingest(state,[raw(1,undefined,{published_label:'2026-11-16',published_at:'2026-11-16',publication_precision:'day'})],policy,{now});assert.equal(Object.values(state.posts)[0].latest.published_at,'2026-11-16');
});
test('recent relative candidates are displayed separately from date-confirmed new counts',()=>{
 const state=emptyState();ingest(state,[raw(1,'Shopee MY refund',{published_label:'40分钟前',publication_precision:'relative_approximate',publication_browser_offset_minutes:480})],policy,{now});const s=socialSummary(Object.values(state.posts),now);assert.equal(s.new_count,0);assert.equal(s.relative_recent.length,1);assert(renderSocialSummary(s).includes('≈ 2026-11-17 15:20 MYT'));assert.equal(socialSummary(Object.values(state.posts),'2026-11-19T08:00:00Z').relative_recent.length,0);
});

test('yesterday 16:14 normalizes to an unambiguous year-month-day 24-hour MYT clock',()=>{
 const r=parsePublicationLabel('昨天 16:14','2026-11-18T02:00:00Z',{offsetMinutes:480});assert.equal(r.publication_display,'2026-11-17 16:14 MYT (UTC+08:00)');assert.equal(r.publication_is_estimate,false);
});
test('elapsed minutes calculate approximate clock from the record capture time, not report time',()=>{
 const r=parsePublicationLabel('40分钟前','2026-11-18T01:59:00Z',{offsetMinutes:480});assert.equal(r.publication_estimate_day,'2026-11-18');assert(r.publication_display.startsWith('≈ 2026-11-18 09:19 MYT'));assert(r.publication_is_estimate);assert.equal(r.published_at,null);
});
test('missing year uses explicit opt-in assumption and rolls back a future month/day',()=>{
 const a=parsePublicationLabel('03-08',now,{offsetMinutes:480,inferMissingYear:true});assert(a.publication_display.includes('2026-03-08'));assert(a.publication_display.includes('year assumed'));assert.equal(a.published_at,null);
 const b=parsePublicationLabel('12-25',now,{offsetMinutes:480,inferMissingYear:true});assert.equal(b.publication_estimate_day,'2025-12-25');
 const c=parsePublicationLabel('02-29',now,{offsetMinutes:480,inferMissingYear:true});assert.equal(c.publication_estimate_day,'2024-02-29');assert.equal(parsePublicationLabel('99-99',now,{offsetMinutes:480,inferMissingYear:true}).publication_estimate_day,null);
});
test('invalid relative clocks are never normalised into valid time',()=>{
 assert.equal(parsePublicationLabel('昨天 25:88',now,{offsetMinutes:480}).published_at,null);assert.equal(parsePublicationLabel('2026-11-17 25:88',now).published_at,null);
});
test('English enrichment is bound to exact original text and survives metric-only changes',()=>{
 const p={latest:{text:'退款'},translation_en:{text:'Refund',source_text_hash:hash('退款')}};assert.equal(englishText(p),'Refund');p.latest.likes=20;assert.equal(englishText(p),'Refund');p.latest.text='物流';assert.equal(englishText(p),'');
});
test('English translations and readable dates appear in cards and CSV, with original retained',()=>{
 const s=emptyState();ingest(s,[raw(1,'虾皮退款',{published_label:'昨天 16:14',publication_browser_offset_minutes:480})],policy,{now});const p=Object.values(s.posts)[0];p.translation_en={text:'Shopee refund',source_text_hash:hash(p.latest.text)};writeReport(reportData(s,policy,now),dir+'/translated');const html=fs.readFileSync(dir+'/translated/dashboard.html','utf8');assert(html.includes('Shopee refund'));assert(html.includes('class="post-original"'));assert(html.includes('class="post-english"'));assert(html.includes('2026-11-16 16:14 MYT'));const r=parseCSV(fs.readFileSync(dir+'/translated/tracker.csv','utf8'))[0];assert.equal(r['English translation (captured text only)'],'Shopee refund');assert.equal(r['Original captured text'],'虾皮退款');assert(r['Publication normalized display'].includes('2026-11-16 16:14'));
});

test('compact publication shows only date/time and estimate symbol while retaining evidence in tooltip',()=>{
 const r=record('test',{published_label:'40分钟前',publication_browser_offset_minutes:480});const d=compactPublication(r);assert.equal(d.text,'≈ 2026-11-17 15:20 MYT');assert(!d.text.includes('calculated'));assert(d.tooltip.includes('40分钟前'));
 const year=compactPublication(record('test',{published_label:'03-08',publication_browser_offset_minutes:480}));assert.equal(year.text,'≈ 2026-03-08');
});
const decisionFor=(text,extra={})=>{const r=record(text,extra);return handlingRecommendation({latest:r,analysis:analyze(r,policy)}).decision;};
test('handling differentiates explicit complaint and generic ambiguous title',()=>{
 assert.equal(decisionFor('Shopee MY refund rejected. Filed KPDN complaint'),'needs_handling');assert.equal(decisionFor('Shopee'),'review_needed');assert.equal(decisionFor('效率',{query:'SPX express'}),'review_needed');
});
test('handling does not suppress a complaint just because promotional language is present',()=>{
 assert.equal(decisionFor('Shopee voucher promo but my refund was refused'),'needs_handling');assert.equal(decisionFor('🇲🇾 Shopee退款，有人有经验吗？'),'needs_handling');
});
test('handling excludes stock-market SPX and obvious promotional content from CS queue',()=>{
 assert.equal(decisionFor('SPX 0DTE trading review'),'no_cs_handling');assert.equal(decisionFor('ShopeePay new-user voucher perks'),'no_cs_handling');assert.equal(decisionFor('🇲🇾马来西亚副业分享｜Shopee也能赚佣金！'),'no_cs_handling');
});
test('handling distinguishes tutorials and other-platform disputes from a Shopee complaint',()=>{
 assert.equal(decisionFor('Shopee客服怎么找？在线+热线+表单一条龙'),'no_cs_handling');assert.equal(decisionFor('Lazada seller refuses a refund'),'no_cs_handling');
});
test('detailed cards put original title first with smaller translation and labelled missing engagement',()=>{
 const state=emptyState();ingest(state,[raw(1,'虾皮退款',{likes:null,comments:null,likes_label:'Like'})],policy,{now});const p=Object.values(state.posts)[0];p.translation_en={text:'Shopee refund',source_text_hash:hash(p.latest.text)};writeReport(reportData(state,policy,now),dir+'/compact');const html=fs.readFileSync(dir+'/compact/dashboard.html','utf8');const card=html.slice(html.indexOf('<article '));assert(card.indexOf('class="post-original"')<card.indexOf('class="post-english"'));assert(card.includes('Likes: not shown'));assert(card.includes('Comments: not captured'));assert(!card.includes('unknown comments'));assert(html.includes('id="handling"'));const summary=readJSON(dir+'/compact/summary.json');assert.equal(Object.values(summary.handling_suggestions).reduce((a,b)=>a+b,0),1);
});
test('handling suggestions never fabricate recorded CCS or SME actions',()=>{
 const s=emptyState();ingest(s,[raw(1,'Shopee MY refund rejected',{likes:100})],policy,{now});const social=socialSummary(Object.values(s.posts),now);assert.equal(social.topics[0].needs_handling,1);assert.equal(social.topics[0].ccs,0);assert.equal(social.topics[0].sme,0);assert.equal(social.topics[0].no_action,0);
});

test('mixed tutorial risk and explicit help are not silently dismissed',()=>{
 assert.equal(decisionFor('求助，怎么投诉虾皮平台啊？'),'needs_handling');
 assert.equal(decisionFor('SPX 未收货自救Tips'),'review_needed');
 assert.notEqual(decisionFor('10分钟，搞定Shoppe开店，拒绝信息差'),'needs_handling');
 assert.notEqual(decisionFor('跪求会做shopee seller 的创业人帮忙'),'needs_handling');
});
let failures=0;for(const [name,fn]of tests){try{await fn();console.log('PASS '+name);}catch(e){failures++;console.error('FAIL '+name+'\n'+e.stack);}}
console.log(JSON.stringify({tests:tests.length,passed:tests.length-failures,failed:failures,note:'Local tests, mocked external connectors, and synthetic browser fixture only; not live XHS/Chrome/API validation'}));
fs.rmSync(dir,{recursive:true,force:true});if(failures)process.exitCode=1;
