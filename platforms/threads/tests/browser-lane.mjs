// Threads browser-lane tests. Offline: the extractor runs against a synthetic DOM, not threads.com.
// Passing proves the extraction logic and lifecycle wiring, NOT that live Threads markup matches.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import {readJSON,atomic,parseCSV} from '../../../packages/core/src/io.mjs';
import {emptyState} from '../../../packages/core/src/core.mjs';
import {expression,MAX_POSTS} from '../src/browser-extractor.mjs';
import {browserLifecycle,browserQueries,searchUrl,loadBrowserConfig} from '../scripts/browser-lane.mjs';
import {loadQueries} from '../scripts/lifecycle.mjs';

const tests=[];const test=(n,f)=>tests.push([n,f]);

// ---- minimal DOM: enough for the selectors the extractor uses ----
class El{
 constructor(tag,attrs={},children=[],text=''){this.tag=tag;this.attrs=attrs;this.children=[];this.text=text;this.parentElement=null;this.hidden=false;for(const c of children)this.append(c);}
 append(c){c.parentElement=this;this.children.push(c);return this;}
 getAttribute(k){return this.attrs[k]??null;}
 getClientRects(){let e=this;while(e){if(e.hidden)return [];e=e.parentElement;}return [{}];}
 get innerText(){if(this.getClientRects().length===0)return '';const parts=[this.text,...this.children.map(c=>c.innerText)].filter(Boolean);return parts.join('\n');}
 *walk(){for(const c of this.children){yield c;yield* c.walk();}}
 matches(sel){return sel.split(',').some(s=>match(this,s.trim()));}
 querySelectorAll(sel){return [...this.walk()].filter(e=>e.matches(sel));}
 querySelector(sel){return this.querySelectorAll(sel)[0]??null;}
 closest(sel){let e=this;while(e){if(e.matches&&e.matches(sel))return e;e=e.parentElement;}return null;}
}
function match(el,s){
 const m=s.match(/^([a-z]*)((?:\[[^\]]+\])*)$/i);if(!m)throw Error('unsupported selector '+s);
 if(m[1]&&el.tag!==m[1])return false;
 for(const [,k,op,v] of m[2].matchAll(/\[([\w-]+)(?:([*]?=)"([^"]*)")?\]/g)){
  const a=el.attrs[k];if(a==null)return false;if(op==='='&&a!==v)return false;if(op==='*='&&!a.includes(v))return false;
 }
 return true;
}
const h=(tag,attrs,...kids)=>new El(tag,attrs??{},kids.filter(k=>typeof k!=='string'),kids.filter(k=>typeof k==='string').join(''));
const t=s=>h('span',{},s);
function post(handle,code,text,{likes='12',time='2h',datetime='2026-11-30T06:00:00.000Z',quote=null,embed=false}={}){
 return h('div',{class:'x1'},
  h('div',{},h('a',{href:'/@'+handle},t(handle)),t('Verified'),h('a',{href:'/@'+handle+'/post/'+code},h('time',{datetime},time))),
  h('div',{},t(text)),
  ...(quote?[quote]:[]),
  ...(embed?[]:[h('div',{},h('div',{role:'button'},h('svg',{'aria-label':'Like'}),t(likes)),h('div',{role:'button'},h('svg',{'aria-label':'Reply'}),t('3')))]));
}
function run(doc){return JSON.parse(JSON.stringify(vm.runInNewContext(expression,{document:doc,Date})));}

test('Extractor reads visible posts: link, text, likes, exact time; drops handle and counts',()=>{
 const doc=h('main',{},post('alice','DAbC_1','Shopee refund rejected, going to TTPM'),post('bob','DAbC_2','虾皮退款被拒绝'));
 const r=run(doc);
 assert.equal(r.cards.length,2);
 assert.deepEqual(r.cards[0],{href:'/@alice/post/DAbC_1',text:'Shopee refund rejected, going to TTPM',likes_label:'12',published_label:'2h',published_at:'2026-11-30T06:00:00.000Z'});
 assert.ok(!r.cards[0].text.includes('alice')&&!/\b3\b/.test(r.cards[0].text));
});
test('Extractor caps at 12, skips hidden posts and duplicate links, never mutates the page',()=>{
 const posts=[];for(let i=0;i<20;i++)posts.push(post('u'+i,'CODE'+String(i).padStart(2,'0'),'Shopee post '+i));
 posts[1].hidden=true;
 const doc=h('main',{},...posts,post('u0','CODE00','duplicate render'));
 const before=JSON.stringify(doc,(k,v)=>k==='parentElement'?undefined:v);
 const r=run(doc);
 assert.equal(r.cards.length,MAX_POSTS);assert.ok(!r.cards.some(c=>c.href.endsWith('CODE01')));
 assert.equal(new Set(r.cards.map(c=>c.href)).size,MAX_POSTS);
 assert.equal(JSON.stringify(doc,(k,v)=>k==='parentElement'?undefined:v),before);
 assert.ok(!/click\(|scroll|fetch\(|XMLHttpRequest|dispatchEvent|\.value\s*=/.test(expression),'extractor must stay read-only');
});
test('Quote post: outer post keeps its own text; quoted post is not merged into it',()=>{
 const quoted=post('carol','QUOTE1','original complaint text',{embed:true});
 const doc=h('main',{},post('dave','OUTER1','Same thing happened to me with Shopee',{quote:quoted}));
 const r=run(doc);
 const outer=r.cards.find(c=>c.href.endsWith('OUTER1'));
 assert.equal(outer.text,'Same thing happened to me with Shopee');
 assert.equal(r.cards.find(c=>c.href.endsWith('QUOTE1')).text,'original complaint text','quoted post captured separately');
 // Two neighbouring feed posts where one is image-only must NOT borrow the neighbour's text.
 const r2=run(h('main',{},post('img','IMAGE1',''),post('nb','NEIGH1','neighbour text')));
 assert.equal(r2.cards.find(c=>c.href.endsWith('IMAGE1')).text,'');
});
test('No posts rendered returns zero cards (operator must confirm no-results vs loading/login)',()=>{
 const r=run(h('main',{},h('div',{},t('Log in to see more'))));
 assert.equal(r.cards.length,0);assert.equal(r.visible_time_elements,0);
});
test('Non-English like label or hidden counts stay unknown, not zero',()=>{
 const p=post('eve','EVE001','Shopee late delivery',{likes:'Suka'});
 const r=run(h('main',{},p));assert.equal(r.cards[0].likes_label,'');
});

test('Config: search URL template, keyword-only queries, fixed scope',()=>{
 const cfg=loadBrowserConfig();assert.equal(cfg.max_posts_per_query,12);
 assert.equal(searchUrl('Shopee refund',cfg),'https://www.threads.com/search?q=Shopee%20refund&serp_type=default&filter=recent');
 const qs=browserQueries(loadQueries(),cfg);assert.ok(qs.length>=10&&qs.every(q=>q.search_mode!=='TAG'));
});

test('Browser lane end to end: checkpoint, finalize, dedup with API IDs, exact page times',async()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'threads-browser-'));atomic(root+'/state.json',emptyState());
 const qs=[{label:'Shopee refund',q:'Shopee refund',search_mode:'KEYWORD'},{label:'Shopee scam',q:'Shopee scam',search_mode:'KEYWORD'},{label:'Shopee MY',q:'Shopee MY',search_mode:'KEYWORD'}];
 const lc=browserLifecycle({root,queries:qs,jitter:{draw:()=>0,sleep:async()=>{}}});
 atomic(root+'/control/verified-release.json',{version:'threads-browser-1',release_hash:lc.releaseHash(),verified_at:new Date().toISOString(),suites:'test-harness'});
 const b=await lc.begin();assert.deepEqual(b.queries,qs.map(q=>q.label));
 const cap=doc=>({...run(doc),observed_at:new Date().toISOString()});
 const r1={query:'Shopee refund',...cap(h('main',{},post('alice','REF001','Shopee refund rejected, filing at TTPM'),post('bob','REF002','Shopee refund came through, thanks')))};
 const r2={query:'Shopee scam',...cap(h('main',{},post('alice','REF001','Shopee refund rejected, filing at TTPM'),post('cat','SCM001','Kena tipu seller Shopee, barang tak sampai')))};
 assert.equal(lc.checkpoint(r1).status,'complete');assert.equal(lc.checkpoint(r2).status,'complete');
 assert.equal(lc.checkpoint({query:'Shopee MY',observed_at:new Date().toISOString(),cards:[],status:'blocked',reason:'login_required'}).status,'blocked');
 const out=lc.finalize({translations:[]});
 const s=readJSON(root+'/state.json');
 assert.deepEqual(Object.keys(s.posts).sort(),['threads:REF001','threads:REF002','threads:SCM001']);
 assert.equal(out.counts.new,3);assert.equal(out.coverage.complete,2);assert.equal(out.coverage.blocked,1);
 assert.equal(s.posts['threads:REF001'].analysis.priority,'P1');assert.equal(s.posts['threads:REF001'].latest.likes,12);
 assert.equal(s.posts['threads:REF001'].latest.publication_basis,'page_datetime_attribute');
 const html=fs.readFileSync(root+'/running/dashboard.html','utf8');assert.match(html,/THREADS PULSE/);assert.match(html,/2026-11-30 14:00 MYT/);
 assert.equal(parseCSV(fs.readFileSync(root+'/running/tracker.csv','utf8')).length,3);
});
test('Checkpoint refuses more than 12 cards and queries outside the fixed scope',async()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'threads-browser-'));atomic(root+'/state.json',emptyState());
 const qs=[{label:'Shopee refund',q:'Shopee refund',search_mode:'KEYWORD'}];
 const lc=browserLifecycle({root,queries:qs,jitter:{draw:()=>0,sleep:async()=>{}}});
 atomic(root+'/control/verified-release.json',{version:'threads-browser-1',release_hash:lc.releaseHash(),verified_at:new Date().toISOString(),suites:'test-harness'});
 await lc.begin();
 const cards=Array.from({length:13},(_,i)=>({href:'/@u/post/CODE'+String(i).padStart(2,'0'),text:'x',published_at:''}));
 assert.throws(()=>lc.checkpoint({query:'Shopee refund',observed_at:new Date().toISOString(),cards}),/at most 12/);
 assert.throws(()=>lc.checkpoint({query:'Something else',observed_at:new Date().toISOString(),cards:[]}),/outside fixed scope/);
});

let passed=0;
for(const [n,f] of tests){try{await f();passed++;console.log('PASS '+n);}catch(e){console.error('FAIL '+n+'\n'+(e.stack??e));process.exitCode=1;}}
console.log(`${passed}/${tests.length} threads browser-lane tests passed (synthetic DOM; live Threads markup not verified)`);
