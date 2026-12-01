// Malaysia rule regressions found in live multi-platform runs (Dec 2026). Offline.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {analyze} from '../src/core.mjs';
import {handlingRecommendation} from '../src/handling.mjs';
import {normalizeDateLabel} from '../scripts/browser-lane.mjs';
const pol=JSON.parse(fs.readFileSync(new URL('../config/policy.json',import.meta.url),'utf8'));
const o='2026-12-01T06:00:00.000Z';
const judge=t=>{const r={text:t,url:'https://www.threads.com/@a/post/ABCDE',query:'@shopeemy',observed_at:o,capture_scope:'x'};const a=analyze(r,pol);return {p:a.priority,h:handlingRecommendation({latest:r,analysis:a}).decision};};
const cases=[
 ['Malay non-delivery + no refund needs handling at P2',()=>assert.deepEqual(judge('Shopee Malaysia parcel tak sampai 2 minggu, refund pun tak dapat'),{p:'P2',h:'needs_handling'})],
 ['Malay CS complaint is P2 needs handling',()=>assert.deepEqual(judge('Customer service kat @shopeemy memang teruk'),{p:'P2',h:'needs_handling'})],
 ['Malay affiliate promo is not a CS case',()=>assert.equal(judge('KAKI SOSEJ WAJIB CUBA! KLIK SINI UNTUK BELI SEKARANG: s.shopee.com.my/xx #shopeemy').h,'no_cs_handling')],
 ['Appeal request tagging @shopee_my needs handling',()=>assert.equal(judge('Hi @shopee_my kindly check my appeal on fb reels rewards').h,'needs_handling')],
 ['How-to tutorial is not a CS case',()=>assert.equal(judge('How To Contact Shopee Customer Service [2026 Guide]').h,'no_cs_handling')],
 ['Malaysian executive name still needs a word boundary',()=>assert.notEqual(judge('Shopee Juara Lokal | Modernising Malaysian Homes').p,'P1')],
 ['TikTok month-day labels get the capture year, or last year if in the future',()=>{assert.equal(normalizeDateLabel('6-11',o),'2026-06-11');assert.equal(normalizeDateLabel('12-25',o),'2025-12-25');assert.equal(normalizeDateLabel('2021-6-14',o),'2021-06-14');assert.equal(normalizeDateLabel('13-40',o),'13-40');assert.equal(normalizeDateLabel('3d ago',o),'3d ago');}],
];
let n=0;for(const [name,f] of cases){try{f();n++;}catch(e){console.error('FAIL '+name+'\n'+e.message);process.exitCode=1;}}
console.log(n+'/'+cases.length+' Malaysia rule assertions passed');
