// Generic browser lane (the XHS lean-hourly-1 operating model) for any platform in src/platforms.mjs.
// A browser agent drives a session a person signed into manually; this module does everything deterministic.
// Load reduction only: one search at a time, fixed 30 s gap, 0-10 min start spread, persistent stop gate.
// No random clicks, scrolling, mouse movement, stealth settings, CAPTCHA solving or identity rotation.
import fs from 'node:fs';
import path from 'node:path';
import {readJSON,atomic} from '../src/io.mjs';
import {emptyState,count} from '../src/core.mjs';
import {PLATFORMS} from '../src/platforms.mjs';
import {parsePublicationLabel} from '../src/capture-fields.mjs';
import {buildCardExtractor} from '../src/card-extractor.mjs';
import {createLifecycle} from './run-lifecycle.mjs';
import {run as gateRun,blockGate,decision} from './browser-safety.mjs';

import {fileURLToPath} from 'node:url';
const CORE=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
export const CORE_TESTS=['run.mjs','run-delta.mjs','lean-hourly.mjs','reconcile.mjs','pilot-health.mjs','browser-safety.mjs','start-jitter.mjs','rules-my.mjs'];

import {pageTimestamp,makeObservation} from '../src/observation.mjs';
import {expandCompactAgo,normalizeDateLabel} from '../src/capture-fields.mjs';
export {pageTimestamp,makeObservation,expandCompactAgo,normalizeDateLabel};
export function loadPlatformConfig(project){
 const queries=JSON.parse(fs.readFileSync(project+'/config/queries.json','utf8'));
 const browser=JSON.parse(fs.readFileSync(project+'/config/browser.json','utf8'));
 const labels=new Set(),list=(queries.queries??[]).map(x=>{const q={label:String(x.label??'').trim(),q:String(x.q??x.label??'').trim()};if(!q.label||labels.has(q.label))throw Error('Missing or duplicate query label '+q.label);labels.add(q.label);return q;});
 if(!list.length||list.length>40)throw Error('Configure 1-40 queries');
 if(browser.max_posts_per_query!==12)throw Error('max_posts_per_query must stay 12 (same bounded scope as XHS)');
 return {queries:list,browser};
}

export function createBrowserLane({platform,project,root,queries,browser,jitter}){
 const P=PLATFORMS[platform];if(!P)throw Error('Unknown platform '+platform);
 const cfg=browser??loadPlatformConfig(project).browser,qs=queries??loadPlatformConfig(project).queries;
 const t=new URL(cfg.search_url_template.replace('{q}','x'));
 if(t.protocol!=='https:'||!P.hosts.has(t.hostname)||!cfg.search_url_template.includes('{q}'))throw Error('search_url_template must be an https URL on a '+P.label+' host containing {q}');
 const expression=buildCardExtractor(cfg.extractor,12);
 const observation=makeObservation({source:platform+'_browser_first_batch',captureScope:'first_batch_visible_result_text',
  evidenceRef:'Visible '+P.label+' search-result text only (first 12, no scrolling or opening items). '+(cfg.evidence_note??'Media, comments and replies not reviewed.')});
 const lc=createLifecycle({
  version:platform+'-browser-1',platform,project,root,queries:qs.map(q=>q.label),maxCards:12,linkBase:P.defaultBase,observation,
  policyPath:CORE+'/config/policy.json',
  testFiles:['run.mjs',...CORE_TESTS.map(f=>path.relative(project+'/tests',CORE+'/tests/'+f))],
  hashDirs:['src','scripts','config','tests',...['src','scripts','config'].map(d=>path.relative(project,CORE+'/'+d))],
  jitter,
  caveat:'Bounded first-12 visible '+P.label+' search results per query, ranked by '+P.label+' for the signed-in account; not full-platform coverage or verified incidents.'
 });
 const searchUrl=q=>cfg.search_url_template.replace('{q}',encodeURIComponent(q));
 return {lc,expression,searchUrl,queries:qs,platform:P};
}

export function runBrowserLaneCli(lane,root,argv=process.argv.slice(2)){
 const [cmd,arg]=argv,gate=root+'/control/browser-safety.json';
 return (async()=>{
  try{
   if(!fs.existsSync(root+'/state.json')){fs.mkdirSync(root,{recursive:true});atomic(root+'/state.json',emptyState());}
   let out;
   if(cmd==='preflight')out=await lane.lc.preflight();
   else if(cmd==='begin'){const b=await lane.lc.begin();out={...b,queries:lane.queries.map(q=>({label:q.label,url:lane.searchUrl(q.q)}))};}
   else if(cmd==='pace'){await gateRun('pace',gate);return;}
   else if(cmd==='block')out=blockGate(gate,arg,'reported by browser operator');
   else if(cmd==='extractor'){console.log(lane.expression);return;}
   else if(cmd==='checkpoint')out=lane.lc.checkpoint(readJSON(arg));
   else if(cmd==='translation-plan')out=lane.lc.translationPlan();
   else if(cmd==='finalize')out=lane.lc.finalize({translations:arg?readJSON(arg):[]});
   else if(cmd==='status')out={gate:decision(fs.existsSync(gate)?readJSON(gate):{},Date.now())};
   else throw Error('Use preflight|begin|pace|extractor|checkpoint <file>|block <category>|translation-plan|finalize [file]|status');
   console.log(JSON.stringify(out,null,2));
  }catch(e){console.error(e.message);process.exitCode=1;}
 })();
}
