#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {emptyState,ingest,coverage,updateWorkflow,reportData,hash,timestamp} from './core.mjs';
import {readJSON,atomic,locked,loadBatch,csv} from './io.mjs';
import {writeReport} from './report.mjs';
import {fetchFeed} from './feed.mjs';
import {enrich} from './ai.mjs';
import {saveIssue} from './issues.mjs';
const base=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
function args(a){const o={};for(let i=0;i<a.length;i++){if(!a[i].startsWith('--'))throw Error('Expected --flag');const k=a[i].slice(2);if(k in o)throw Error('Duplicate flag '+k);o[k]=a[i+1]&&!a[i+1].startsWith('--')?a[++i]:true;}return o;}
export async function main(argv=process.argv.slice(2)){
 const [command='help',...rest]=argv;const a=args(rest);
 if(command==='help'){console.log(`XHS PULSE (pilot, no direct XHS API or automatic message sending)
 ingest --input export.json|.jsonl|.csv --state data/state.json --out data/report [--mode backfill|live]
 poll --feed-url https://approved-provider/export --approved-feed --state ... --out ...
 watch --inbox inbox --state ... --out ... [--interval 60] [--mode live]
 report --state ... --out ...
 coverage --input sweep.json --state ...
 update --id xhs:NOTE_ID --patch decision.json --state ...
 issue --input issue.json --state ...
 alerts --state ... --out data/outbox.json
 review-alert --id ALERT_ID --decision approved|rejected --reviewer LABEL --state ...
 ai --ids xhs:ID,xhs:ID --allow-ai-egress --state ...
 plan --out data/plan
 prune --before YYYY-MM-DDTHH:MM:SSZ --state ...
All notification output is drafts only. AI, feed and capture connectors need approved access.
Optional flags: --config path, --now exact-ISO (testing only).
`);return;}
 const known=new Set(['input','state','out','mode','feed-url','approved-feed','inbox','interval','id','patch','decision','reviewer','ids','allow-ai-egress','before','config','now']);
 for(const k of Object.keys(a))if(!known.has(k))throw Error('Unknown flag --'+k);
 const policy=readJSON(a.config??base+'/config/policy.json');
 const now=a.now??new Date().toISOString();if(!timestamp(now))throw Error('Invalid --now exact ISO timestamp');
 const statePath=a.state??'.local/state.json',out=a.out??'.local/report';
 const get=()=>fs.existsSync(statePath)?readJSON(statePath,100000000):emptyState();
 const transact=fn=>locked(statePath,()=>{const s=get();if(s.schema!==1)throw Error('Unsupported state schema');const result=fn(s);atomic(statePath,s);return result;});
 const render=()=>writeReport(reportData(get(),policy,now),out);
 if(command==='ingest'){
  if(typeof a.input!=='string')throw Error('--input required');
  const b=loadBatch(a.input,policy.max_bytes);
  const result=transact(s=>{const r=ingest(s,b.records,policy,{now,mode:a.mode??'backfill'});if(b.coverage)coverage(s,b.coverage);return r;});render();console.log(JSON.stringify(result));
 }else if(command==='poll'){
  if(typeof a['feed-url']!=='string')throw Error('--feed-url required');
  const batch=await fetchFeed(a['feed-url'],{approved:a['approved-feed']===true,maxPages:policy.feed_max_pages,maxBytes:policy.max_bytes,token:process.env.PULSE_FEED_TOKEN,minPauseMs:policy.collection?.min_pause_ms??2000,maxPauseMs:policy.collection?.max_pause_ms??5000});
  const result=transact(s=>ingest(s,batch.records,policy,{now,mode:a.mode??'live'}));render();console.log(JSON.stringify({...result,pages:batch.pages}));
 }else if(command==='report'){console.log(JSON.stringify(render()));
 }else if(command==='coverage'){
  if(typeof a.input!=='string')throw Error('--input required');console.log(JSON.stringify(transact(s=>coverage(s,readJSON(a.input)))));
 }else if(command==='update'){
  if(typeof a.id!=='string'||typeof a.patch!=='string')throw Error('--id and --patch required');console.log(JSON.stringify(transact(s=>updateWorkflow(s,a.id,readJSON(a.patch),now))));
 }else if(command==='issue'){
  if(typeof a.input!=='string')throw Error('--input required');console.log(JSON.stringify(transact(s=>saveIssue(s,readJSON(a.input),now))));
 }else if(command==='alerts'){
  const alerts=Object.values(get().alerts);atomic(out,{notice:'DRAFTS ONLY. Review, then wire an approved delivery adapter; this command sends nothing.',alerts});console.log(JSON.stringify({drafts:alerts.length,path:out}));
 }else if(command==='review-alert'){
  if(!['approved','rejected'].includes(a.decision)||typeof a.reviewer!=='string')throw Error('Decision approved/rejected and reviewer required');
  transact(s=>{if(!s.alerts[a.id])throw Error('Unknown alert');Object.assign(s.alerts[a.id],{status:a.decision,reviewed_by:a.reviewer,reviewed_at:now});s.audit.push({at:now,action:'alert_review',id:a.id,reviewer:a.reviewer,decision:a.decision});});console.log('Alert decision saved. No message sent.');
 }else if(command==='ai'){
  const s=get(),ids=typeof a.ids==='string'?a.ids.split(','):[];
  if(!ids.length||new Set(ids).size!==ids.length||ids.some(id=>!s.posts[id]))throw Error('Choose 1–20 distinct known post IDs');
  const posts=ids.map(id=>s.posts[id]);
  const fingerprints=Object.fromEntries(posts.map(p=>[p.id,p.analysis.content_fingerprint]));
  const results=await enrich(posts,{endpoint:process.env.PULSE_AI_ENDPOINT,model:process.env.PULSE_AI_MODEL,token:process.env.PULSE_AI_KEY,allowEgress:a['allow-ai-egress']===true});
  transact(current=>{for(const r of results){if(current.posts[r.id]?.analysis.content_fingerprint!==fingerprints[r.id])throw Error('Content changed during AI request; no enrichment saved');}for(const r of results)current.posts[r.id].ai={...r,at:now};current.audit.push({at:now,action:'ai_enrichment',ids});});
  console.log(JSON.stringify({enriched:results.length,note:'AI suggestions stored separately. Rule priority unchanged; no automatic alerts or action.'}));
 }else if(command==='plan'){
  const queries=readJSON(base+'/config/queries.json');atomic(out+'/search-matrix.json',queries);
  atomic(out+'/search-matrix.csv',csv([['ID','Search text (space-separated, not Boolean API syntax)','Suggested frequency','Responsible role','Surface','Category','Language','Lane','Legacy ID','Caveat'],...queries.map(q=>[q.id,q.query,q.cadence,q.owner,q.surface,q.category??'',q.language??'',q.lane??'',q.legacy_id??'',q.note??''])]));
  console.log(JSON.stringify({queries:queries.length,out,note:'Plan only; not proof searches were run'}));
 }else if(command==='watch'){
  if(typeof a.inbox!=='string'||!fs.statSync(a.inbox).isDirectory())throw Error('--inbox must be a directory');
  const seconds=Number(a.interval??60);if(!Number.isFinite(seconds)||seconds<10)throw Error('Interval must be at least 10s');
  let stopped=false;process.on('SIGINT',()=>{stopped=true;});process.on('SIGTERM',()=>{stopped=true;});
  console.log('Watching export inbox; no XHS browsing or alerts sent. Use .part then rename complete files.');
  while(!stopped){
   for(const name of fs.readdirSync(a.inbox).filter(n=>/\.(json|jsonl|csv)$/.test(n)).sort().slice(0,100)){
    const file=path.join(a.inbox,name);if(!fs.statSync(file).isFile())continue;
    try{const text=fs.readFileSync(file);if(text.length>policy.max_bytes)throw Error('Inbox file too large');const digest=hash(text);if(get().ingestions.some(x=>x.file_hash===digest))continue;
     const b=loadBatch(file,policy.max_bytes),at=new Date().toISOString();
     const result=transact(s=>{const r=ingest(s,b.records,policy,{now:at,mode:a.mode??'live'});r.file_hash=digest;if(b.coverage)coverage(s,b.coverage);return r;});
     writeReport(reportData(get(),policy,at),out);console.log(JSON.stringify({file:name,...result}));
    }catch(e){console.error(JSON.stringify({file:name,error:e.message,at:new Date().toISOString()}));}
   }
   if(!stopped)await new Promise(r=>setTimeout(r,seconds*1000));
  }
 }else if(command==='prune'){
  const before=timestamp(a.before);if(!before)throw Error('--before must be an exact timestamp; export a backup first');
  const r=transact(s=>{const ids=Object.values(s.posts).filter(p=>p.workflow.status==='closed'&&Date.parse(p.last_seen)<Date.parse(before)).map(p=>p.id);for(const id of ids)delete s.posts[id];for(const [id,alert] of Object.entries(s.alerts))if(ids.includes(alert.post_id))delete s.alerts[id];s.audit.push({at:now,action:'prune_closed',count:ids.length});return {pruned:ids.length};});console.log(JSON.stringify(r));
 }else throw Error('Unknown command '+command);
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(e=>{console.error('ERROR: '+e.message);if(e.action)console.error(JSON.stringify({action:e.action,status:e.status,retry_after_seconds:e.retry_after_seconds??null,retry_after_date:e.retry_after_date??null,note:'No retry scheduled. Operator must review access/provider cooldown before another run.'}));process.exitCode=1;});
