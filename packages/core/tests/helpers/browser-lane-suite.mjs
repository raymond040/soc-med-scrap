// Shared regression suite for browser-lane platforms. Each platform supplies its identity cases and a
// synthetic results-page builder that mirrors the structure its selectors expect. Offline only.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {canonical,emptyState} from '../../src/core.mjs';
import {readJSON,atomic,parseCSV} from '../../src/io.mjs';
import {blockGate} from '../../scripts/browser-safety.mjs';
import {h,runExpression} from './fake-dom.mjs';
export {h};

export async function runBrowserLaneSuite({platform,brand,lane,identity,page,expectCard,expectPublication,expectMode='seed'}){
 const tests=[];const test=(n,f)=>tests.push([n,f]);
 const L=lane();
 const items=n=>Array.from({length:n},(_,i)=>({handle:'user'+i,id:identity.makeId(i),text:'Shopee refund rejected '+i,likes:String(10+i)}));

 test('Identity: valid links share one ID; invalid links are rejected',()=>{
  for(const group of identity.same){const ids=new Set(group.map(u=>canonical(u).id));assert.equal(ids.size,1,group.join(' | '));assert.ok([...ids][0].startsWith(platform+':'));}
  for(const u of identity.invalid)assert.throws(()=>canonical(u),u);
 });
 test('Extractor reads visible result cards with clean text, href and fields',()=>{
  const it=items(2);const r=runExpression(L.expression,page(it));
  assert.equal(r.cards.length,2);assert.equal(r.container_mode,expectMode);
  for(let i=0;i<2;i++){const c=r.cards[i];assert.equal(canonical(new URL(c.href,L.platform.defaultBase).href).id,platform+':'+it[i].id);expectCard(c,it[i]);}
 });
 test('Extractor caps at 12, skips hidden cards and duplicates, never changes the page',()=>{
  const it=items(20);const doc=page(it,{hide:[1],duplicate:0});const before=JSON.stringify(doc,(k,v)=>k==='parentElement'?undefined:v);
  const r=runExpression(L.expression,doc);
  assert.equal(r.cards.length,12);assert.equal(new Set(r.cards.map(c=>c.href)).size,12);
  assert.ok(!r.cards.some(c=>canonical(new URL(c.href,L.platform.defaultBase).href).id===platform+':'+it[1].id),'hidden card skipped');
  assert.equal(JSON.stringify(doc,(k,v)=>k==='parentElement'?undefined:v),before);
  assert.ok(!/\.click\(|scroll|fetch\(|XMLHttpRequest|dispatchEvent|\.value\s*=|\.focus\(/.test(L.expression),'extractor must stay read-only');
 });
 test('Falls back to link-anchored cards when the card selector no longer matches',()=>{
  const r=runExpression(L.expression,page(items(3),{noSeed:true}));
  assert.equal(r.container_mode,'link_climb');assert.equal(r.cards.length,3);assert.ok(r.cards.every(c=>c.text.includes('Shopee refund rejected')));
 });
 test('Empty page returns no cards (operator must confirm no-results vs login wall)',()=>{
  const r=runExpression(L.expression,h('main',{},h('div',{},'Log in to continue')));assert.equal(r.cards.length,0);
 });
 test('Config: fixed scope, search URL on the platform host, valid queries',()=>{
  assert.ok(L.queries.length>=10);assert.equal(new URL(L.searchUrl('Shopee refund')).protocol,'https:');
  assert.ok(L.platform.hosts.has(new URL(L.searchUrl('Shopee refund')).hostname));assert.match(L.searchUrl('虾皮 退款'),/%E8%99%BE/);
 });
 test('End to end: checkpoint, dedup across queries, blocked query, finalize, reports',async()=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),platform+'-lane-'));atomic(root+'/state.json',emptyState());
  const qs=[{label:'Shopee refund',q:'Shopee refund'},{label:'Shopee scam',q:'Shopee scam'},{label:'Shopee MY',q:'Shopee MY'}];
  const {lc,expression}=lane({root,queries:qs,jitter:{draw:()=>0,sleep:async()=>{}}});
  atomic(root+'/control/verified-release.json',{version:platform+'-browser-1',release_hash:lc.releaseHash(),verified_at:new Date().toISOString(),suites:'test-harness'});
  await lc.begin();
  const a={handle:'alice',id:identity.makeId(101),text:'Shopee refund rejected after 3 weeks, filing at TTPM',likes:'12'};
  const b={handle:'bob',id:identity.makeId(102),text:'Kena tipu seller Shopee, barang tak sampai',likes:'3'};
  const cap=(query,list)=>({query,...runExpression(expression,page(list))});
  assert.equal(lc.checkpoint(cap('Shopee refund',[a])).status,'complete');
  assert.equal(lc.checkpoint(cap('Shopee scam',[a,b])).status,'complete');
  assert.equal(lc.checkpoint({query:'Shopee MY',observed_at:new Date().toISOString(),cards:[],status:'blocked',reason:'captcha'}).status,'blocked');
  const out=lc.finalize({translations:[]});
  const s=readJSON(root+'/state.json');
  assert.deepEqual(Object.keys(s.posts).sort(),[platform+':'+a.id,platform+':'+b.id].sort());
  assert.equal(out.counts.new,2);assert.equal(out.coverage.complete,2);assert.equal(out.coverage.blocked,1);
  assert.equal(s.posts[platform+':'+a.id].analysis.priority,'P1','TTPM complaint is P1');
  expectPublication?.(s.posts[platform+':'+a.id].latest);
  const html=fs.readFileSync(root+'/running/dashboard.html','utf8');assert.ok(html.includes(brand));assert.ok(!html.includes('XHS PULSE'));
  assert.equal(parseCSV(fs.readFileSync(root+'/running/tracker.csv','utf8')).length,2);
  blockGate(root+'/control/browser-safety.json','captcha');
  await assert.rejects(()=>lc.begin(),/gate blocked/i);
 });

 let passed=0;
 for(const [n,f] of tests){try{await f();passed++;console.log('PASS '+n);}catch(e){console.error('FAIL '+n+'\n'+(e.stack??e));process.exitCode=1;}}
 console.log(`${passed}/${tests.length} ${platform} browser-lane tests passed (synthetic page; live markup not verified)`);
}
