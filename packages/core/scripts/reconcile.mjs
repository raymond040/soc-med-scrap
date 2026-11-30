#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {readJSON,atomic,locked,csv,parseCSV} from '../src/io.mjs';
import {canonical,reportData} from '../src/core.mjs';
import {writeReport} from '../src/report.mjs';
import {platformForPosts} from '../src/platforms.mjs';
const base=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
export const myDay=iso=>new Date(Date.parse(iso)+8*3600000).toISOString().slice(0,10);
const inDay=(iso,day)=>Number.isFinite(Date.parse(iso))&&myDay(iso)===day;
export function reconcileData(state,day,now){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||new Date(day+'T00:00:00Z').toISOString().slice(0,10)!==day)throw Error('Invalid calendar day');
 if(!Number.isFinite(Date.parse(now)))throw Error('Invalid generation time');
 if(day>myDay(now))throw Error('Cannot reconcile a future day');
 if(state.schema!==1)throw Error('Unsupported state schema');
 const seen=new Set();const posts=Object.values(state.posts);
 for(const p of posts){const id=canonical(p.latest.url).id;if(id!==p.id||seen.has(id))throw Error('Duplicate or inconsistent post identity: '+id);seen.add(id);}
 const selected=posts.filter(p=>inDay(p.first_seen,day)||inDay(p.last_seen,day)||(p.observations??[]).some(o=>inDay(o.observed_at,day)));
 const rows=selected.map(p=>{const observations=new Set((p.observations??[]).filter(o=>inDay(o.observed_at,day)).map(o=>o.observed_at));return {post_id:p.id,new_to_repository:inDay(p.first_seen,day),observation_timestamps_retained:observations.size,first_seen:p.first_seen,last_seen:p.last_seen,observation_basis:p.latest.observation_basis};});
 return {day,timezone:'Asia/Kuala_Lumpur (UTC+8)',generated_at:now,status:day===myDay(now)?'provisional_current_day':'reconciled_available_evidence',unique_posts:rows.length,new_to_repository:rows.filter(r=>r.new_to_repository).length,previously_known_posts_seen:rows.filter(r=>!r.new_to_repository).length,master_unique_posts:posts.length,master_unique_post_ids:seen.size,ingestions_recorded:(state.ingestions??[]).filter(r=>inDay(r.at,day)),rows,caveats:['Counts refer to observed post IDs, not confirmed incidents or all platform posts.','New-to-repository does not mean newly published.','Daily membership uses retained first/last sightings and observation history; legacy observation history is bounded and may be incomplete.','Post details and workflow reflect the state at generation, not a reconstructed midnight snapshot.','Ingestion counts are processing batches, not proof that all planned queries ran.','Topic clusters are suggestions, not verified common root causes.']};
}
export function reconcile({statePath,out,day,now=new Date().toISOString(),policyPath=base+'/config/policy.json',archiveHourly=false,runDelta,platform}){
 // Read under the existing state lock. No changes are made to the master state.
 const state=locked(statePath,()=>readJSON(statePath,100000000));
 const policy=readJSON(policyPath);const rec=reconcileData(state,day,now);
 const P=platformForPosts(Object.values(state.posts),platform);platform=P.key;
 const master=out+'/running';writeReport(reportData(state,policy,now),master,{runDelta,platform});
 const tracker=parseCSV(fs.readFileSync(master+'/tracker.csv','utf8'));
 const heads=tracker.length?Object.keys(tracker[0]):['Post ID'];
 atomic(master+'/tracker.csv',csv([[...heads,'Last observed UTC','Retained observation timestamps','Seen on reconciliation day'],...tracker.map(r=>{const p=state.posts[r['Post ID']];return [...heads.map(h=>r[h]),p.last_seen,new Set((p.observations??[]).map(o=>o.observed_at)).size,rec.rows.some(x=>x.post_id===p.id)];})]));
 atomic(master+'/repository.json',{generated_at:now,notice:'One record per canonical post ID; allegations and handling suggestions require review. Related distinct posts are not automatically merged.',posts:state.posts,issues:state.issues});
 const ids=new Set(rec.rows.map(r=>r.post_id));const subset={...state,posts:Object.fromEntries(Object.entries(state.posts).filter(([,p])=>ids.has(p.id)))};
 const daily=out+'/daily/'+day;writeReport(reportData(subset,policy,now),daily,{runDelta,platform});
 atomic(daily+'/reconciliation.json',rec);
 atomic(daily+'/reconciliation.csv',csv([['Post ID','New to repository on day','Retained observation timestamps on day','First seen UTC','Last seen UTC','Observation basis'],...rec.rows.map(r=>[r.post_id,r.new_to_repository,r.observation_timestamps_retained,r.first_seen,r.last_seen,r.observation_basis])]));
 const banner=`<section class="notice"><h2>Daily reconciliation · ${day} · MYT</h2><p><b>${rec.unique_posts}</b> unique observed posts · <b>${rec.new_to_repository}</b> new to repository · <b>${rec.previously_known_posts_seen}</b> previously known posts seen again. Status: ${rec.status}.</p><p>Generated ${now}. Repeated sightings do not create extra tracker rows. New-to-repository is not newly published. Details reflect the state at generation; retained history may be incomplete. This is not a full-platform complaint count.</p></section>`;
 const html=fs.readFileSync(daily+'/dashboard.html','utf8').replace('<h1>'+P.brand+'</h1>','<h1>'+P.brand+' · Daily</h1>'+banner);atomic(daily+'/dashboard.html',html);
 if(archiveHourly){const archive=out+'/hourly/'+now.replace(/[:.]/g,'-');writeReport(reportData(state,policy,now),archive,{runDelta,platform});atomic(archive+'/reconciliation.json',rec);}
 atomic(out+'/latest-reconciliation.json',{...rec,rows:undefined,paths:{running:master,daily}});
 return {day,unique_posts:rec.unique_posts,new_to_repository:rec.new_to_repository,master_unique_posts:rec.master_unique_posts,running:master,daily,master_state_unchanged:true};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{const a={};for(let i=2;i<process.argv.length;i++){const k=process.argv[i];if(!['--state','--out','--day','--archive-hourly'].includes(k))throw Error('Unknown flag '+k);a[k]=k==='--archive-hourly'?true:process.argv[++i];}
 const now=new Date().toISOString();console.log(JSON.stringify(reconcile({statePath:a['--state']??'/workspace/output/xhs-live/state.json',out:a['--out']??'/workspace/output/xhs-live',day:a['--day']??myDay(now),now,archiveHourly:!!a['--archive-hourly']})));}catch(e){console.error(e.message);process.exitCode=1;}
}
