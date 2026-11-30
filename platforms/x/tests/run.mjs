// X browser-lane tests (synthetic page mirroring X's article[data-testid="tweet"] structure; not live X).
import assert from 'node:assert/strict';
import {runBrowserLaneSuite,h} from '../../../packages/core/tests/helpers/browser-lane-suite.mjs';
import {lane} from '../scripts/browser-lane.mjs';
const T='2026-11-30T06:00:00.000Z';
function card(it,{seed=true,quote=false}={}){
 return h(seed?'article':'div',seed?{'data-testid':'tweet'}:{},
  h('div',{},h('a',{href:'/'+it.handle},h('span',{},it.handle)),h('a',{href:'/'+it.handle+'/status/'+it.id},h('time',{datetime:T},'2h'))),
  h('div',{'data-testid':'tweetText'},h('span',{},it.text)),
  ...(quote?[h('div',{},h('div',{'data-testid':'tweetText'},h('span',{},'quoted text')),h('a',{href:'/other/status/1111111111'},h('span',{},'Show'))) ]:[]),
  h('div',{role:'group'},h('div',{'data-testid':'reply'},h('span',{},'4')),h('div',{'data-testid':'like'},h('span',{},it.likes))));
}
function page(items,{hide=[],duplicate=null,noSeed=false}={}){
 const cards=items.map((it,i)=>{const c=card(it,{seed:!noSeed});if(hide.includes(i))c.hidden=true;return c;});
 if(duplicate!=null)cards.push(card(items[duplicate],{seed:!noSeed}));
 return h('main',{},h('section',{},...cards));
}
await runBrowserLaneSuite({platform:'x',brand:'X PULSE',lane,page,
 identity:{makeId:i=>String(1862000000000000000n+BigInt(i)),
  same:[['https://x.com/ShopeeMY/status/1862000000000000001','https://twitter.com/ShopeeMY/status/1862000000000000001?s=20','https://mobile.twitter.com/renamed/status/1862000000000000001/photo/1','https://x.com/i/web/status/1862000000000000001']],
  invalid:['https://x.com/home','https://x.com/ShopeeMY','https://x.com/search?q=shopee','https://evil.com/a/status/1862000000000000001','https://x.com/bad-handle!/status/1862000000000000001']},
 expectCard:(c,it)=>{assert.equal(c.text,it.text);assert.equal(c.likes_label,it.likes);assert.equal(c.published_at,T);assert.equal(c.href,'/'+it.handle+'/status/'+it.id);},
 expectPublication:p=>{assert.equal(p.publication_basis,'page_datetime_attribute');}
});
// X-specific: a quote post keeps only its own text, not the quoted post's.
{const {runExpression}=await import('../../../packages/core/tests/helpers/fake-dom.mjs');
 const r=runExpression(lane().expression,h('main',{},card({handle:'dave',id:'1862000000000000099',text:'Same happened to me with Shopee',likes:'1'},{quote:true})));
 try{assert.equal(r.cards.length,1);assert.equal(r.cards[0].text,'Same happened to me with Shopee');console.log('PASS Quote post keeps only its own text');}
 catch(e){console.error('FAIL Quote post keeps only its own text\n'+e.stack);process.exitCode=1;}}
