#!/usr/bin/env node
// Threads browser lane — the same operating model as XHS lean-hourly-1:
// an agent with a browser tool drives a logged-in session the user signed into manually;
// this script handles everything deterministic (gate, pacing, checkpoints, dedup, triage, reports).
//
//   node scripts/browser-lane.mjs preflight
//   node scripts/browser-lane.mjs begin                    -> prints run id and the queries + search URLs
//   node scripts/browser-lane.mjs pace                     -> wait the fixed 30 s gap, before EACH navigation
//   node scripts/browser-lane.mjs extractor                -> prints the read-only DOM expression
//   node scripts/browser-lane.mjs checkpoint <raw.json>    -> after EACH query
//   node scripts/browser-lane.mjs block <category>         -> on login wall / CAPTCHA / rate / access restriction
//   node scripts/browser-lane.mjs translation-plan
//   node scripts/browser-lane.mjs finalize [translations.json]
//   node scripts/browser-lane.mjs status
//
// Shares the Threads master (platforms/threads-live/state.json) with the API lane, so a post seen by either
// lane is one record. Only one lane may run at a time (the active-run pointer enforces this).
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {readJSON} from '../../../packages/core/src/io.mjs';
import {emptyState} from '../../../packages/core/src/core.mjs';
import {atomic} from '../../../packages/core/src/io.mjs';
import {createLifecycle} from '../../../packages/core/scripts/run-lifecycle.mjs';
import {run as gateRun,blockGate,decision} from '../../../packages/core/scripts/browser-safety.mjs';
import {browserObservation} from '../src/map.mjs';
import {expression,MAX_POSTS} from '../src/browser-extractor.mjs';
import {PROJECT,CORE,DEFAULT_ROOT,loadQueries} from './lifecycle.mjs';

export function loadBrowserConfig(file=PROJECT+'/config/browser.json'){
 const c=JSON.parse(fs.readFileSync(file,'utf8'));
 const t=new URL(c.search_url_template.replace('{q}','x'));
 if(t.protocol!=='https:'||!['www.threads.com','www.threads.net'].includes(t.hostname)||!c.search_url_template.includes('{q}'))throw Error('search_url_template must be an https://www.threads.com URL containing {q}');
 if(c.max_posts_per_query!==MAX_POSTS)throw Error('max_posts_per_query must stay '+MAX_POSTS+' to match the extractor scope');
 return c;
}
export function browserQueries(queries=loadQueries(),cfg=loadBrowserConfig()){
 return queries.filter(q=>cfg.include_tag_queries||q.search_mode!=='TAG');
}
export function searchUrl(q,cfg=loadBrowserConfig()){return cfg.search_url_template.replace('{q}',encodeURIComponent(q));}

export function browserLifecycle({root=DEFAULT_ROOT,queries=browserQueries(),jitter}={}){
 return createLifecycle({
  version:'threads-browser-1',platform:'threads',project:PROJECT,root,
  queries:queries.map(q=>q.label),maxCards:MAX_POSTS,linkBase:'https://www.threads.com',
  observation:browserObservation,policyPath:CORE+'/config/policy.json',
  testFiles:['run.mjs','browser-lane.mjs',...['run.mjs','run-delta.mjs','lean-hourly.mjs','reconcile.mjs','pilot-health.mjs','browser-safety.mjs','start-jitter.mjs','rules-my.mjs'].map(f=>'../../../packages/core/tests/'+f)],
  hashDirs:['src','scripts','config','tests','../../packages/core/src','../../packages/core/scripts','../../packages/core/config'],
  jitter,
  caveat:'Bounded first-12 visible Threads search results per query, ranked by Threads for the signed-in account; not full-platform coverage or verified incidents.'
 });
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [cmd,arg]=process.argv.slice(2),root=DEFAULT_ROOT,gate=root+'/control/browser-safety.json';
 (async()=>{
  try{
   if(!fs.existsSync(root+'/state.json')){fs.mkdirSync(root,{recursive:true});atomic(root+'/state.json',emptyState());}
   const qs=browserQueries(),lc=browserLifecycle({root,queries:qs});let out;
   if(cmd==='preflight')out=await lc.preflight();
   else if(cmd==='begin'){const b=await lc.begin();out={...b,queries:qs.map(q=>({label:q.label,url:searchUrl(q.q)}))};}
   else if(cmd==='pace'){await gateRun('pace',gate);return;}
   else if(cmd==='block'){out=blockGate(gate,arg,'reported by browser operator');}
   else if(cmd==='extractor'){console.log(expression);return;}
   else if(cmd==='checkpoint')out=lc.checkpoint(readJSON(arg));
   else if(cmd==='translation-plan')out=lc.translationPlan();
   else if(cmd==='finalize')out=lc.finalize({translations:arg?readJSON(arg):[]});
   else if(cmd==='status')out={gate:decision(fs.existsSync(gate)?readJSON(gate):{},Date.now())};
   else throw Error('Use preflight|begin|pace|extractor|checkpoint <file>|block <category>|translation-plan|finalize [file]|status');
   console.log(JSON.stringify(out,null,2));
  }catch(e){console.error(e.message);process.exitCode=1;}
 })();
}
