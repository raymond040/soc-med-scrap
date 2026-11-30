import assert from 'node:assert/strict';import fs from 'node:fs';import {startJitter,MAX_DELAY_MS} from '../scripts/start-jitter.mjs';
const root='/tmp-files/jitter-test-'+Date.now();let n=Date.parse('2026-11-20T04:00:00Z'),waits=[];const opts={root,now:()=>n,sleep:async ms=>{waits.push(ms);n+=ms;}};
try{
 const a=await startJitter({...opts,runId:'a',draw:()=>MAX_DELAY_MS});assert.equal(a.delay_ms,600000);assert.deepEqual(waits,[600000]);
 const b=await startJitter({...opts,runId:'a',draw:()=>{throw Error('redrawn');}});assert.equal(b.waited_this_invocation_ms,0);
 const c=await startJitter({...opts,runId:'zero',draw:()=>0});assert.equal(c.delay_ms,0);
 await assert.rejects(()=>startJitter({...opts,runId:'../bad'}),/stable run ID/);
 await assert.rejects(()=>startJitter({...opts,runId:'bad',draw:()=>600001}),/Invalid jitter/);
 fs.writeFileSync(root+'/browser-safety.json',JSON.stringify({paused:true,reason:'captcha'}));await assert.rejects(()=>startJitter({...opts,runId:'blocked',draw:()=>0}),/gate blocked/);
 fs.writeFileSync(root+'/browser-safety.json','{}');await assert.rejects(()=>startJitter({...opts,runId:'blocked-during-wait',draw:()=>50,sleep:async ms=>{n+=ms;fs.writeFileSync(root+'/browser-safety.json',JSON.stringify({paused:true,reason:'rate_limit'}));}}),/gate blocked/);
 console.log('7 jitter tests passed: bounds, resume without redraw, zero, invalid ID, invalid delay, pre-wait gate, post-wait gate. No real sleep or website access.');
}finally{fs.rmSync(root,{recursive:true,force:true});}
