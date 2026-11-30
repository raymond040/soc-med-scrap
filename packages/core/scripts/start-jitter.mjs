#!/usr/bin/env node
// Bounded start-time spreading. Does not bypass platform restrictions.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomInt} from 'node:crypto';
import {atomic,locked,readJSON} from '../src/io.mjs';
import {decision} from './browser-safety.mjs';
export const MAX_DELAY_MS=600000;
export async function startJitter({runId,root='/workspace/output/xhs-live/control',now=()=>Date.now(),draw=()=>randomInt(0,MAX_DELAY_MS+1),sleep=ms=>new Promise(r=>setTimeout(r,ms))}){
 if(!/^[A-Za-z0-9_-]{1,100}$/.test(runId??''))throw Error('A stable run ID of 1-100 letters, digits, underscores or hyphens is required');
 const gate=root+'/browser-safety.json',file=root+'/start-jitter/'+runId+'.json';
 const check=()=>{const d=locked(gate,()=>decision(fs.existsSync(gate)?readJSON(gate):{},now()));if(!d.allowed)throw Error('Collection gate blocked: '+d.reason);};
 check();
 const p=locked(file,()=>{
  if(fs.existsSync(file))return readJSON(file);
  const delay=draw();if(!Number.isInteger(delay)||delay<0||delay>MAX_DELAY_MS)throw Error('Invalid jitter delay');
  const at=now(),p={run_id:runId,selected_at:new Date(at).toISOString(),delay_ms:delay,not_before:new Date(at+delay).toISOString(),status:'waiting'};atomic(file,p);return p;
 });
 if(p.run_id!==runId||!Number.isFinite(Date.parse(p.not_before))||!Number.isInteger(p.delay_ms)||p.delay_ms<0||p.delay_ms>MAX_DELAY_MS)throw Error('Invalid saved jitter plan');
 if(now()<Date.parse(p.selected_at))throw Error('Clock moved backwards; review before collection');
 const remaining=p.status==='completed'?0:Math.max(0,Date.parse(p.not_before)-now());
 if(remaining>MAX_DELAY_MS)throw Error('Jitter clock inconsistency');
 if(remaining)await sleep(remaining);
 if(now()<Date.parse(p.not_before))throw Error('Wait ended before planned start');
 check();
 const result={...p,status:'completed',completed_at:p.completed_at??new Date(now()).toISOString()};
 locked(file,()=>atomic(file,result));
 return {...result,waited_this_invocation_ms:remaining,note:'Start-time spreading only; normal pacing and access checks still required'};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))startJitter({runId:process.argv[2]}).then(r=>console.log(JSON.stringify(r))).catch(e=>{console.error(e.message);process.exitCode=2;});
