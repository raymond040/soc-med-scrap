import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {canonical,norm,ranks} from './core.mjs';
import {PLATFORMS} from './platforms.mjs';
import {englishText} from './presentation.mjs';
import {handlingRecommendation,handlingLabels} from './handling.mjs';
import {atomic,escapeHTML as e} from './io.mjs';
const DEFAULT_CONTEXT=fileURLToPath(new URL('../../xhs-live/control/latest-run-delta.json',import.meta.url));
export function safeNoteURL(href,base=PLATFORMS.xhs.defaultBase){
 try { const u=new URL(String(href??''),base),c=canonical(u.href),bare=u.origin+u.pathname;
  // Path-only form keeps XHS output unchanged; platforms whose ID lives in the query (YouTube ?v=) fall back to the canonical URL.
  try{canonical(bare);return bare;}catch{return c.url;} } catch { return null; }
}
const numeric=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
export function buildRunDelta(before,after,observations,meta){
 if(!before?.posts||!after?.posts||!Array.isArray(observations))throw Error('Need baseline, current state and this-run raw observations');
 if(!meta?.run_id||!Number.isFinite(Date.parse(meta.started_at))||!Number.isFinite(Date.parse(meta.ended_at))||Date.parse(meta.ended_at)<Date.parse(meta.started_at))throw Error('Invalid run metadata');
 const c=meta.coverage;
 if(!c||!['planned','complete','partial','failed','blocked','pending'].every(k=>Number.isInteger(c[k])&&c[k]>=0)||c.complete+c.partial+c.failed+c.blocked+c.pending!==c.planned)throw Error('Coverage counts must partition planned queries');
 const coverage={...c,attempted:c.complete+c.partial+c.failed+c.blocked};
 const fresh=new Map();
 for(const r of observations){
  const id=canonical(r.url).id,t=Date.parse(r.observed_at);
  if(!Number.isFinite(t)||t<Date.parse(meta.started_at)||t>Date.parse(meta.ended_at))throw Error('Observation outside run window');
  if(!after.posts[id])throw Error('Observed ID missing from updated master: '+id);
  // Compare only fresh captured fields, not preserved historical metrics.
  if(!fresh.has(id)||t>=Date.parse(fresh.get(id).observed_at))fresh.set(id,r);
 }
 const result={schema:1,run_id:meta.run_id,started_at:meta.started_at,ended_at:meta.ended_at,coverage,
 status:c.complete===c.planned&&c.planned>0?'complete':fresh.size?'partial':c.blocked?'blocked':'failed',
 reporting_rule:'Only first-seen IDs or measured material changes are hourly highlights. Re-observation alone is not a development.',
 material_change_policy:{content:'Different nonempty captured text at the same capture scope; title changes require review, not a confirmed incident update.',priority:'Increased rule priority at the same policy version; still unverified.',likes:'Increase of at least 20 likes AND 50% over a positive prior captured count; from zero at least 20. Reporting threshold only, not a validated virality/risk threshold.'},
 new_posts:[],changed_posts:[],unchanged_repeats:[],enrichment_only:[],outstanding_review:[]};
 for(const [id,r]of fresh){
  const old=before.posts[id],post=after.posts[id];
  const item={id,url:safeNoteURL(r.url),original_title:r.text??'',english:englishText(post),handling:{...handlingRecommendation(post),label:handlingLabels[handlingRecommendation(post).decision]},priority:post.analysis?.priority??null,first_seen:post.first_seen,observed_at:r.observed_at,likes:numeric(r.likes)?r.likes:null};
  if(!old){result.new_posts.push({...item,reason:'First captured in this repository; not necessarily newly published.'});continue;}
  const changes=[],enrichment=[];
  const sameScope=!!r.capture_scope&&r.capture_scope===old.latest.capture_scope;
  if(sameScope&&norm(r.text)&&norm(old.latest.text)&&norm(r.text)!==norm(old.latest.text))changes.push({field:'captured_text',before:old.latest.text,after:r.text,basis:'Same capture scope; verify source before treating as an incident update.'});
  if(sameScope&&old.analysis?.policy_version&&old.analysis.policy_version===post.analysis?.policy_version&&ranks[post.analysis.priority]<ranks[old.analysis.priority])changes.push({field:'rule_priority',before:old.analysis.priority,after:post.analysis.priority,basis:'Rule suggestion only; not a verified escalation.'});
  if(numeric(r.likes)&&numeric(old.latest.likes)){
   const delta=r.likes-old.latest.likes;
   if(delta>=20&&(old.latest.likes===0||delta/old.latest.likes>=0.5))changes.push({field:'likes',before:old.latest.likes,after:r.likes,delta,percent:old.latest.likes?Math.round(delta/old.latest.likes*1000)/10:null,baseline_observed_at:old.latest.observed_at,basis:'Change since previous captured count, not necessarily over one hour.'});
  }else if(numeric(r.likes))enrichment.push('Previously missing like count now captured');
  if(!norm(old.latest.text)&&norm(r.text))enrichment.push('Previously missing text now captured');
  if(changes.length)result.changed_posts.push({...item,changes});
  else {result.unchanged_repeats.push(id);if(enrichment.length)result.enrichment_only.push({id,details:enrichment});}
 }
 // Existing unresolved items belong in a separate backlog, never the new-development list.
 for(const p of Object.values(after.posts))if(before.posts[p.id]&&!['closed','resolved'].includes(p.workflow?.status)&&['P0','P1'].includes(p.analysis?.priority))result.outstanding_review.push({id:p.id,priority:p.analysis.priority,status:p.workflow?.status??'unknown',owner:p.workflow?.owner??null});
 result.counts={unique_observed:fresh.size,new:result.new_posts.length,materially_changed:result.changed_posts.length,unchanged_repeats:result.unchanged_repeats.length,enrichment_only:result.enrichment_only.length,outstanding_review:result.outstanding_review.length};
 if(result.counts.new+result.counts.materially_changed+result.counts.unchanged_repeats!==fresh.size)throw Error('Delta categories do not partition observations');
 return result;
}
export function renderRunDelta(d){
 if(!d)return '<section id="hourly-developments" class="notice"><h2>Latest scan developments</h2><p>Run-delta comparison unavailable. The cumulative lists below are not new-this-hour alerts.</p></section>';
 const rows=[...d.new_posts.map(p=>({...p,kind:'New to repository'})),...d.changed_posts.map(p=>({...p,kind:'Materially changed'}))];
 const list=rows.map(p=>`<li><b>${e(p.kind)}${p.handling?' · '+e(p.handling.label):''}</b>: <a href="${e(p.url)}" target="_blank" rel="noopener noreferrer">${e(p.original_title)}</a>${p.english?`<br><small>${e(p.english)}</small>`:''}${p.changes?`<br><small>${e(p.changes.map(c=>c.field==='likes'?`Likes ${c.before} → ${c.after} (+${c.delta}); baseline ${c.baseline_observed_at}`:c.field==='rule_priority'?`Rule priority ${c.before} → ${c.after}; unverified`:'Captured text changed; source review required').join('; '))}</small>`:''}</li>`).join('');
 return `<section id="hourly-developments" class="notice"><h2>Latest scan developments — ${e(d.status)}</h2><p>Run ${e(d.run_id)} · ${e(d.started_at)} → ${e(d.ended_at)} (UTC).</p><p>Queries: ${d.coverage.complete}/${d.coverage.planned} complete; ${d.coverage.partial} partial; ${d.coverage.failed} failed; ${d.coverage.blocked} blocked; ${d.coverage.pending} not attempted.</p><p><b>${d.counts.new} newly discovered</b> · <b>${d.counts.materially_changed} materially changed</b> · ${d.counts.unchanged_repeats} unchanged repeats (not highlighted).</p>${list?`<ul>${list}</ul>`:'<p><b>No new or materially changed posts captured in this scan.</b> This is not evidence of no complaints.</p>'}<p class="small">New to repository ≠ newly published. ${d.counts.enrichment_only} repeat posts gained previously missing fields; enrichment alone is not a new risk. ${d.counts.outstanding_review} existing P0/P1 suggestions remain in the cumulative review queue, not fresh alerts. Material engagement change uses a provisional ≥20-like AND ≥50% increase threshold (from zero: ≥20); not a validated risk measure. All signals remain unverified.</p></section>`;
}
export function latestRunDelta(){
 if(!fs.existsSync(DEFAULT_CONTEXT))return null;
 const d=JSON.parse(fs.readFileSync(DEFAULT_CONTEXT,'utf8'));
 if(d.schema!==1||!d.counts||!Array.isArray(d.new_posts)||!Array.isArray(d.changed_posts))throw Error('Invalid latest-run delta context');
 return d;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try {const a={};for(let i=2;i<process.argv.length;i+=2)a[process.argv[i]]=process.argv[i+1];for(const k of ['--before','--state','--observations','--meta','--out'])if(!a[k])throw Error('Missing '+k);const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));const d=buildRunDelta(read(a['--before']),read(a['--state']),read(a['--observations']),read(a['--meta']));atomic(a['--out'],d);console.log(JSON.stringify({run_id:d.run_id,status:d.status,counts:d.counts,out:a['--out']}));}catch(err){console.error(err.message);process.exitCode=1;}
}
