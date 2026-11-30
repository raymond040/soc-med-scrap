// Generic run lifecycle: preflight -> begin -> per-query checkpoint -> translation-plan -> finalize.
// Extracted from the XHS lean-hourly-1 workflow. Platform specifics come from a profile object.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {atomic,locked,readJSON} from '../src/io.mjs';
import {canonical,count,hash,ingest,normalizeRecord,reportData} from '../src/core.mjs';
import {safeNoteURL,buildRunDelta} from '../src/run-delta.mjs';
import {englishText} from '../src/presentation.mjs';
import {handlingRecommendation,handlingLabels} from '../src/handling.mjs';
import {parsePublicationLabel} from '../src/capture-fields.mjs';
import {reconcile,myDay} from './reconcile.mjs';
import {check} from './pilot-health.mjs';
import {startJitter} from './start-jitter.mjs';
import {decision} from './browser-safety.mjs';
import {writeReport} from '../src/report.mjs';
// Plain ASCII is not proof of English: Malay, Indonesian, Tagalog and Cebuano are mostly ASCII.
// Translate when the text has non-ASCII letters or at least two distinct common non-English function words.
const NON_EN=/\b(?:yang|saya|aku|nak|tak|dah|ini|itu|dengan|untuk|tapi|kalau|sudah|belum|boleh|macam|kena|ada|juga|lagi|gue|banget|nggak|gak|udah|aja|nih|dong|ang|mga|hindi|naman|kasi|yung|lang|talaga|ako|ko|niya|nila|sa|po|jud|kaayo|ug|og|dan|ke|kat|ng|ka|siya|beli|barang|jangan|besok|jadi|kerja|mana|dh|jelah|setelah|gaes|dulu|kene|paling)\b/gi;
export function needsTranslation(text){
 const t=String(text??'');
 if(/[^\x00-\x7f]/.test(t.replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}\u{2000}-\u{206F}\u{20A0}-\u{20CF}\u{2190}-\u{21FF}]/gu,'')))return true;
 return new Set((t.match(NON_EN)??[]).map(w=>w.toLowerCase())).size>=2;
}
export function createLifecycle(profile){
 for(const k of ['version','platform','project','root','queries','maxCards','observation','caveat'])if(profile[k]==null)throw Error('Lifecycle profile missing '+k);
 const VERSION=profile.version,PROJECT=profile.project,ROOT=profile.root,QUERIES=profile.queries,MAX_CARDS=profile.maxCards,CAVEAT=profile.caveat;
 const LINK_BASE=profile.linkBase,POLICY=profile.policyPath??PROJECT+'/config/policy.json';
 const TEST_FILES=profile.testFiles??[],HASH_DIRS=profile.hashDirs??['src','scripts','config','tests','extension'];
 const get=(p,fallback)=>fs.existsSync(p)?readJSON(p,100000000):fallback;
 const stateHash=s=>hash(JSON.stringify(s));
 function paths(root){return {root,state:root+'/state.json',pointer:root+'/control/active-run.json',cache:root+'/control/title-translations.json'};}
 function active(root){const p=paths(root),a=readJSON(p.pointer),l=readJSON(a.ledger);if(!a.id||a.id!==l.run_id)throw Error('Invalid active pointer');return {p,a,l};}
 function sourceFiles(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?sourceFiles(dir+'/'+e.name):e.isFile()&&/\.(mjs|js|json)$/.test(e.name)?[dir+'/'+e.name]:[]);}
 function releaseHash(project=PROJECT){return hash(HASH_DIRS.flatMap(d=>fs.existsSync(project+'/'+d)?sourceFiles(project+'/'+d):[]).sort().map(f=>path.relative(project,f)+':'+hash(fs.readFileSync(f))).join('\n'));}
 async function preflight({root=ROOT,project=PROJECT}={}){
  const p=paths(root),digest=releaseHash(project),marker=root+'/control/verified-release.json',old=get(marker,null);
  let ran=false;
  if(old?.release_hash!==digest){
   for(const file of TEST_FILES){await import(pathToFileURL(project+'/tests/'+file).href);if(process.exitCode)throw Error('Release suite failed: '+file);}
   atomic(marker,{version:VERSION,release_hash:digest,verified_at:new Date().toISOString(),suites:TEST_FILES.join(' + ')});ran=true;
  }
  const gate=decision(get(root+'/control/browser-safety.json',{}),Date.now());
  const health=check({root,backup:true,platform:profile.platform});
  const result={version:VERSION,release_verified:true,full_tests_ran:ran,release_hash:digest,gate,posts:health.unique_posts,backup_path:health.backup_path};
  atomic(root+'/control/lean-preflight.json',result);return result;
 }
 // startedAt: only for importing a capture file made earlier by the PULSE Runner extension. The run window then
// opens at the capture's first observation (recorded as started_at_basis) so those observations stay inside it.
 async function begin({root=ROOT,project=PROJECT,jitter:jitterOptions=profile.jitter??{},startedAt=null}={}){
  if(startedAt!=null){const t=Date.parse(startedAt);if(!Number.isFinite(t)||t>Date.now()||Date.now()-t>7*86400000)throw Error('startedAt must be a real time within the last 7 days');}
  const p=paths(root),gate=decision(get(root+'/control/browser-safety.json',{}),Date.now());if(!gate.allowed)throw Error('Access gate blocked: '+gate.reason);
  const v=get(root+'/control/verified-release.json',null);if(!v||v.release_hash!==releaseHash(project))throw Error('Run preflight for this release first');
  let a=get(p.pointer,null);
  if(a){const l=readJSON(a.ledger);if(l.status!=='waiting_for_jitter')throw Error('Unresolved active run: inspect ledger, do not replay');}
  if(!a){const at=startedAt?new Date(Date.parse(startedAt)).toISOString():new Date().toISOString(),id='scan-'+at.replace(/[^A-Za-z0-9]/g,'-');a={id,ledger:root+'/runs/'+id+'.json'};atomic(a.ledger,{run_id:id,started_at:at,started_at_basis:startedAt?'capture_file_first_observation':'run_begin',status:'waiting_for_jitter',planned_queries:QUERIES.length,platform:profile.platform,queries:QUERIES.map((query,i)=>({id:'q'+(i+1),query,status:'pending'})),ingestion_status:'not_started'});atomic(p.pointer,a);}
  const jitter=await startJitter({runId:a.id,root:root+'/control',...jitterOptions}),l=readJSON(a.ledger),baseline=root+'/runs/'+a.id+'.before.json';
  if(fs.existsSync(baseline))throw Error('Existing baseline requires reconciliation');
  const before=locked(p.state,()=>readJSON(p.state,100000000));atomic(baseline,before);atomic(a.ledger,{...l,status:'ready_for_collection',jitter,baseline_path:baseline,baseline_hash:stateHash(before)});
  return {run_id:a.id,ledger:a.ledger,queries:QUERIES,baseline_path:baseline};
 }
 function normalizeCapture(raw,query){
  if(!raw||!Array.isArray(raw.cards)||raw.cards.length>MAX_CARDS||!Number.isFinite(Date.parse(raw.observed_at)))throw Error('Expected at most '+MAX_CARDS+' captured sections and a real observation time');
  let missing_titles=0,invalid_links=0;const observations=[];
  for(const card of raw.cards){
   const url=safeNoteURL(card.href??card.url,LINK_BASE),text=String(card.text??'').trim();
   if(!url)invalid_links++;if(!text)missing_titles++;if(!url||!text)continue;
   observations.push(profile.observation({card,raw,query,url,text}));
  }
  const status=raw.status==='blocked'?'blocked':raw.status==='failed'?'failed':!raw.cards.length?(raw.zero_results_confirmed===true?'complete':'failed'):missing_titles||invalid_links||raw.status==='partial'?'partial':'complete';
  return {query,status,observed_at:raw.observed_at,rendered_sections:raw.cards.length,readable_observations:observations.length,missing_titles,invalid_links,publication_labels_available:observations.filter(r=>r.published_label||r.published_at).length,zero_results_confirmed:raw.zero_results_confirmed===true,reason:String(raw.reason??''),observations};
 }
 function checkpoint(raw,{root=ROOT}={}){
  const {a,l}=active(root),i=l.queries.findIndex(q=>q.query===raw.query);if(i<0)throw Error('Query outside fixed scope');
  const q=l.queries[i];if(q.status!=='pending')throw Error('Query already recorded; inspect instead of replay');
  if(!['ready_for_collection','collecting'].includes(l.status))throw Error('Run not collecting');
  const capture=normalizeCapture(raw,q.query),file=root+'/runs/'+a.id+'.queries/'+q.id+'.json';
  if(fs.existsSync(file))throw Error('Prior checkpoint file requires reconciliation');
  atomic(file,capture);l.queries[i]={...q,...capture,observations:undefined,capture_path:file};l.status='collecting';atomic(a.ledger,l);
  return {query:q.query,status:capture.status,readable:capture.observations.length,dates:capture.publication_labels_available};
 }
 function captured(l){return l.queries.flatMap(q=>q.capture_path?readJSON(q.capture_path).observations:[]);}
 function translationPlan({root=ROOT,backlogLimit=10}={}){
  const {p,l}=active(root),s=locked(p.state,()=>readJSON(p.state,100000000)),cache=get(p.cache,{}),byHash=new Map();
  const add=(r,id)=>{const key=hash(r.text);if(englishText({latest:r,translation_en:s.posts[id]?.translation_en})||cache[key]?.text)return;if(!needsTranslation(r.text)){cache[key]={text:r.text};return;}if(!byHash.has(key))byHash.set(key,{source_text_hash:key,original:r.text});};
  for(const r of captured(l))add(r,canonical(r.url).id);
  if(!captured(l).length)backlogLimit=0;
  let backlog=0;for(const post of Object.values(s.posts)){if(backlog>=backlogLimit)break;const n=byHash.size;add(post.latest,post.id);if(byHash.size>n)backlog++;}
  atomic(p.cache,cache);const plan=[...byHash.values()];atomic(root+'/runs/'+l.run_id+'.translation-plan.json',plan);return {items:plan,backlog_added:backlog,note:'Translate only these exact strings, no platform lookup or commentary. Cache by source hash; do not invent missing context.'};
 }
 function safeRecord(fresh,old){
  if(!old)return fresh;
  const merged={...old.latest,...fresh};
  for(const k of ['likes','comments','shares'])if(fresh[k]==null){merged[k]=old.latest[k]??null;if(k==='likes')merged.likes_label=old.latest.likes_label??'';}
  const richer=old.latest.capture_scope&&!/title_only/.test(old.latest.capture_scope)&&/title_only/.test(fresh.capture_scope);
  if(richer){merged.text=old.latest.text;merged.ocr_text=old.latest.ocr_text;merged.capture_scope=old.latest.capture_scope;}
  if(merged.text===old.latest.text)merged.translation=old.latest.translation??'';else merged.translation='';
  if(!fresh.published_label&&!fresh.published_at)for(const k of ['published_label','published_at','publication_precision','publication_basis','publication_browser_offset_minutes'])merged[k]=old.latest[k];
  return merged;
 }
 function finalize({root=ROOT,translations=[],now=new Date().toISOString()}={}){
  const {p,a,l}=active(root);if(!l.baseline_path)throw Error('No immutable pre-run baseline');
  const before=readJSON(l.baseline_path,100000000),raw=captured(l),policy=readJSON(POLICY);
  const plan=get(root+'/runs/'+a.id+'.translation-plan.json',[]),allowed=new Set(plan.map(x=>x.source_text_hash)),cache=get(p.cache,{});
  for(const t of translations){if(!allowed.has(t.source_text_hash)||!String(t.text??'').trim())throw Error('Translation not in exact-source plan');cache[t.source_text_hash]={text:String(t.text).trim()};}atomic(p.cache,cache);
  const batchHash=hash(JSON.stringify(raw));let after;
  locked(p.state,()=>{
   const s=readJSON(p.state,100000000),prior=s.ingestions.find(x=>x.run_id===a.id);
   if(prior){if(prior.input_hash!==batchHash)throw Error('Uncertain ingestion hash mismatch');after=s;return;}
   if(stateHash(s)!==l.baseline_hash)throw Error('Master changed since baseline; reconcile before ingestion');
   for(const r of raw)normalizeRecord(r,now);
   if(raw.length){const merged=raw.map(r=>safeRecord(r,s.posts[canonical(r.url).id]));const workflows=Object.fromEntries(Object.entries(s.posts).map(([id,p])=>[id,structuredClone(p.workflow)]));
    const result=ingest(s,merged,policy,{now,mode:'live'});result.run_id=a.id;result.input_hash=batchHash;
    for(const [id,w]of Object.entries(workflows))s.posts[id].workflow=w;
    for(const post of Object.values(s.posts)){const old=before.posts[post.id],fresh=raw.filter(r=>canonical(r.url).id===post.id).at(-1);
     if(fresh){post.latest.publication_observed_at=fresh.published_label?fresh.observed_at:old?.latest.publication_observed_at??old?.latest.observed_at??fresh.observed_at;}
     const key=hash(post.latest.text);if(cache[key])post.translation_en={text:cache[key].text,source_text_hash:key};
    }
    atomic(p.state,s);
   }
   after=s;
  });
  const coverage={planned:QUERIES.length,complete:0,partial:0,failed:0,blocked:0,pending:0};for(const q of l.queries)coverage[q.status]++;
  const delta=buildRunDelta(before,after,raw,{run_id:a.id,started_at:l.started_at,ended_at:now,coverage});
  const currentPath=root+'/control/latest-run-delta.json';atomic(currentPath,delta);atomic(root+'/runs/'+a.id+'.delta.json',delta);atomic(root+'/runs/'+a.id+'.observations.json',raw);
  const priorDay=myDay(new Date(Date.parse(now)-86400000).toISOString());if(raw.length&&!fs.existsSync(root+'/daily/'+priorDay+'/reconciliation.json'))reconcile({statePath:p.state,out:root,day:priorDay,now,policyPath:POLICY,runDelta:delta,platform:profile.platform});
  reconcile({statePath:p.state,out:root,day:myDay(now),now,archiveHourly:true,policyPath:POLICY,runDelta:delta,platform:profile.platform});
  writeReport(reportData(after,policy,now),root+'/report',{runDelta:delta,platform:profile.platform});
  check({root,outputs:true,now,platform:profile.platform});
  for(const dir of ['running','report'])if(readJSON(root+'/'+dir+'/summary.json').latest_run_delta?.run_id!==a.id)throw Error('Output run identity mismatch: '+dir);
  const items=[...delta.new_posts,...delta.changed_posts],classifications={needs_handling:0,no_cs_handling:0,review_needed:0};for(const x of items)classifications[x.handling?.decision??'review_needed']++;
  const freshUnique=[...new Map(raw.map(r=>[canonical(r.url).id,r])).values()];
  const missingTranslations=Object.values(after.posts).filter(p=>!englishText(p)).length;
  const summary={run_id:a.id,status:delta.status,coverage,counts:delta.counts,master_posts:Object.keys(after.posts).length,new_or_changed_handling:classifications,metric_grain:'latest fresh observation per canonical ID',likes_available:freshUnique.filter(r=>Number.isFinite(r.likes)).length,likes_missing:freshUnique.filter(r=>!Number.isFinite(r.likes)).length,publication_labels_available:freshUnique.filter(r=>r.published_label||r.published_at).length,publication_labels_missing:freshUnique.filter(r=>!r.published_label&&!r.published_at).length,translation_backlog:missingTranslations,items,outputs_verified:true,caveat:CAVEAT};
  atomic(root+'/runs/'+a.id+'.summary.json',summary);
  atomic(root+'/runs/'+a.id+'.md',`# Capture health: ${summary.status.toUpperCase()}\n\n${summary.counts.new} newly discovered; ${summary.counts.materially_changed} materially changed; ${summary.counts.unchanged_repeats} unchanged repeats.\n\nQueries: ${coverage.complete} complete, ${coverage.partial} partial, ${coverage.failed} failed, ${coverage.blocked} blocked, ${coverage.pending} pending / ${QUERIES.length}.\n\nMaster: ${summary.master_posts}. Translation backlog: ${missingTranslations}.\n\n${summary.caveat}\n`);atomic(a.ledger,{...l,status:delta.status,ended_at:now,ingestion_status:raw.length?'reconciled':'not_started',input_hash:batchHash,outputs_verified:true,summary_path:root+'/runs/'+a.id+'.summary.json'});
  fs.unlinkSync(p.pointer);return summary;
 }

 return {VERSION,QUERIES,releaseHash,preflight,begin,normalizeCapture,checkpoint,translationPlan,safeRecord,finalize,paths:r=>paths(r??ROOT)};
}
export function runCli(lc,argv=process.argv.slice(2)){
 const [cmd,input]=argv;
 return (async()=>{try{let out;if(cmd==='preflight')out=await lc.preflight();else if(cmd==='begin')out=await lc.begin();else if(cmd==='checkpoint')out=lc.checkpoint(readJSON(input));else if(cmd==='translation-plan')out=lc.translationPlan();else if(cmd==='finalize')out=lc.finalize({translations:input?readJSON(input):[]});else throw Error('Expected preflight|begin|checkpoint|translation-plan|finalize');console.log(JSON.stringify(out));return out;}catch(e){console.error(e.stack??e.message);process.exitCode=1;}})();
}
