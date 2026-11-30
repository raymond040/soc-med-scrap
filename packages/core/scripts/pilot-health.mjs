#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {canonical} from '../src/core.mjs';
import {platformForPosts} from '../src/platforms.mjs';
import {readJSON,locked,atomic,parseCSV} from '../src/io.mjs';
export function validateState(s){
 if(s.schema!==1||!s.posts||typeof s.posts!=='object'||Array.isArray(s.posts))throw Error('Invalid master schema');
 const ids=new Set();
 for(const [key,p] of Object.entries(s.posts)){
  if(!p?.latest||!p.workflow||!p.analysis)throw Error('Incomplete repository record '+key);
  const id=canonical(p.latest.url).id;
  if(key!==id||p.id!==id||ids.has(id))throw Error('Duplicate/inconsistent canonical identity '+key);
  ids.add(id);
  for(const t of [p.first_seen,p.last_seen,p.latest.observed_at])if(!Number.isFinite(Date.parse(t)))throw Error('Invalid observation time '+key);
  for(const metric of ['likes','comments'])if(p.latest[metric]!=null&&(!Number.isFinite(p.latest[metric])||p.latest[metric]<0))throw Error('Invalid engagement '+key);
 }
 return ids;
}
export function check({root='/workspace/output/xhs-live',backup=false,outputs=false,now=new Date().toISOString(),platform}={}){
 const statePath=root+'/state.json';
 const s=locked(statePath,()=>readJSON(statePath,100000000));const ids=validateState(s);
 const bytes=JSON.stringify(s,null,2),sha256=createHash('sha256').update(bytes).digest('hex');
 let backup_path=null;
 if(backup){backup_path=root+'/backups/state-'+now.replace(/[:.]/g,'-')+'.json';atomic(backup_path,bytes);if(createHash('sha256').update(fs.readFileSync(backup_path)).digest('hex')!==sha256)throw Error('Backup integrity mismatch');}
 if(outputs){
  const rows=parseCSV(fs.readFileSync(root+'/running/tracker.csv','utf8'));const exported=rows.map(r=>r['Post ID']);
  if(exported.length!==ids.size||new Set(exported).size!==ids.size||exported.some(id=>!ids.has(id)))throw Error('Running tracker does not match canonical master IDs');
  const summary=readJSON(root+'/running/summary.json');if(summary.total!==ids.size)throw Error('Dashboard summary does not match master count');
  const html=fs.readFileSync(root+'/running/dashboard.html','utf8');const brand=platformForPosts(Object.values(s.posts),platform).brand;if(!html.includes(brand)||!html.includes('</html>'))throw Error('Missing/incomplete running dashboard');
 }
 const last=s.ingestions?.filter(r=>r.mode==='live').at(-1)?.at??null;
 const health={checked_at:now,valid:true,unique_posts:ids.size,last_live_ingestion:last,ingestion_stale:!last||Date.parse(now)-Date.parse(last)>7200000,outputs_verified:outputs,backup_path,master_sha256:sha256,note:'Local integrity and ingestion health only; not proof of browser discovery, scheduled execution, platform completeness or account safety.'};
 atomic(root+'/health.json',health);return health;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{const flags=process.argv.slice(2);if(flags.some(f=>!['--backup','--outputs'].includes(f)))throw Error('Only --backup and --outputs supported');console.log(JSON.stringify(check({backup:flags.includes('--backup'),outputs:flags.includes('--outputs')})));}catch(e){console.error('INTEGRITY CHECK FAILED: '+e.message);process.exitCode=2;}
}
