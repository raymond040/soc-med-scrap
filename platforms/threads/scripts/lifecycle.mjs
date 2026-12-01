#!/usr/bin/env node
// Threads profile for the shared run lifecycle (packages/core/scripts/run-lifecycle.mjs).
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createLifecycle,runCli} from '../../../packages/core/scripts/run-lifecycle.mjs';
import {observation} from '../src/map.mjs';
export const PROJECT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
export const CORE=path.resolve(PROJECT,'../../packages/core');
export const DEFAULT_ROOT=process.env.THREADS_PULSE_ROOT?path.resolve(process.env.THREADS_PULSE_ROOT):path.resolve(PROJECT,'../threads-live');
export function loadQueries(file=PROJECT+'/config/queries.json'){
 const cfg=JSON.parse(fs.readFileSync(file,'utf8')),d=cfg.defaults??{},labels=new Set();
 const list=(cfg.queries??[]).map(x=>{const q={label:String(x.label??'').trim(),q:String(x.q??x.label??'').trim(),search_type:x.search_type??d.search_type??'RECENT',search_mode:x.search_mode??d.search_mode??'KEYWORD',media_type:x.media_type??d.media_type};
  if(!q.label||!q.q)throw Error('Each query needs a label');if(labels.has(q.label))throw Error('Duplicate query label '+q.label);labels.add(q.label);return q;});
 if(!list.length||list.length>60)throw Error('Configure 1-60 queries');
 return list;
}
export function loadCollector(file=PROJECT+'/config/collector.json'){return JSON.parse(fs.readFileSync(file,'utf8'));}
export function threadsLifecycle({root=DEFAULT_ROOT,queries=loadQueries(),collector=loadCollector(),jitter}={}){
 return createLifecycle({
  version:'threads-api-1',platform:'threads',project:PROJECT,root,
  queries:queries.map(q=>q.label),maxCards:collector.limit_per_page*collector.max_pages_per_query,
  linkBase:'https://www.threads.com',observation,policyPath:CORE+'/config/policy.json',
  testFiles:['run.mjs',...['run.mjs','run-delta.mjs','lean-hourly.mjs','reconcile.mjs','pilot-health.mjs','browser-safety.mjs','start-jitter.mjs','rules-my.mjs'].map(f=>'../../../packages/core/tests/'+f)],
  hashDirs:['src','scripts','config','tests','../../packages/core/src','../../packages/core/scripts','../../packages/core/config'],
  jitter,
  caveat:'Official Threads keyword search, bounded per query; ranking and coverage are decided by Meta and some keywords return nothing by policy. Not full-platform coverage or verified incidents.'
 });
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))runCli(threadsLifecycle());
