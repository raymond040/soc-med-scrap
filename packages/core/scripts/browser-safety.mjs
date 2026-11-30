#!/usr/bin/env node
// Load reduction and persistent stop gate, not a detection-evasion mechanism.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {atomic,locked,readJSON} from '../src/io.mjs';
export const GAP_MS=30000;
export function decision(state,now=Date.now()){
 if(state.paused)return {allowed:false,reason:state.reason??'Manual access review required',wait_ms:0};
 const last=Date.parse(state.last_navigation_reserved_at??'');
 if(Number.isFinite(last)&&last>now+GAP_MS) return {allowed:false,reason:'Gate clock inconsistency: review required',wait_ms:0};
 return {allowed:true,wait_ms:Number.isFinite(last)?Math.max(0,last+GAP_MS-now):0};
}
export const RESTRICTION_CATEGORIES=['login_required','captcha','rate_limit','access_restricted','uncertain_access'];
// Persist a stop. There is deliberately no automatic resume: a human clears `paused` after review.
export function blockGate(file,reason,detail=''){
 if(!RESTRICTION_CATEGORIES.includes(reason))throw Error('Use a supported restriction category; do not store page text or credentials');
 const load=()=>fs.existsSync(file)?readJSON(file):{};
 return locked(file,()=>{const s={...load(),paused:true,reason,detail:String(detail).slice(0,200),paused_at:new Date().toISOString()};atomic(file,s);return s;});
}
export async function run(command,file,reason){
 const load=()=>fs.existsSync(file)?readJSON(file):{};
 if(command==='status'){const d=locked(file,()=>decision(load()));console.log(JSON.stringify({...d,note:'Not proof of platform authorization or safety from restrictions'}));if(!d.allowed)process.exitCode=2;return;}
 if(command==='block'){
  if(!reason)throw Error('A generic restriction category is required');
  const categories=['login_required','captcha','rate_limit','access_restricted','uncertain_access'];
  if(!categories.includes(reason))throw Error('Use a supported restriction category; do not store page text or credentials');
  locked(file,()=>atomic(file,{...load(),paused:true,reason,paused_at:new Date().toISOString()}));console.log('Collection persistently paused; future runs must not navigate. Human review required.');return;
 }
 if(command==='pace'){
  const wait=locked(file,()=>{const s=load(),d=decision(s);if(!d.allowed)throw Error('Collection paused: '+d.reason);const target=Date.now()+d.wait_ms;atomic(file,{...s,last_navigation_reserved_at:new Date(target).toISOString()});return d.wait_ms;});
  if(wait)await new Promise(resolve=>setTimeout(resolve,wait));
  const d=locked(file,()=>decision(load()));if(!d.allowed)throw Error('Collection paused while waiting: '+d.reason);
  console.log(JSON.stringify({allowed:true,waited_ms:wait,minimum_navigation_gap_ms:GAP_MS,note:'Fixed load-reduction pacing only; perform at most one search navigation now'}));return;
 }
 throw Error('Use status, pace, or block CATEGORY. No automatic resume command.');
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))run(process.argv[2],process.argv[3]??'/workspace/output/xhs-live/control/browser-safety.json',process.argv[4]).catch(e=>{console.error(e.message);process.exitCode=2;});
