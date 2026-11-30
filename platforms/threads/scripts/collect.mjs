#!/usr/bin/env node
// Threads collector. One deterministic cycle, no LLM needed:
//   check gate + quota -> identify token owner -> begin (start spreading) -> per query: API search -> checkpoint
//   -> translation plan -> finalize (dedup, triage, delta, reports via packages/core).
//
// Commands:
//   node scripts/collect.mjs check-access         Verify the token and show the account it belongs to. No search, no quota used.
//   node scripts/collect.mjs cycle [--no-jitter]  Run one bounded collection cycle.
//   node scripts/collect.mjs status               Show gate, quota and last run without calling the API.
//
// Access: official Threads API only, via THREADS_ACCESS_TOKEN (threads_basic + threads_keyword_search).
// There is no browser automation, no randomised clicking or behavioural mimicry, and no retry after a restriction.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {atomic,locked,readJSON} from '../../../packages/core/src/io.mjs';
import {decision,blockGate} from '../../../packages/core/scripts/browser-safety.mjs';
import {emptyState} from '../../../packages/core/src/core.mjs';
import {apiBase,searchQuery,classifyError} from '../src/threads-api.mjs';
import {toCards} from '../src/map.mjs';
import {threadsLifecycle,loadQueries,loadCollector,DEFAULT_ROOT} from './lifecycle.mjs';

const DAY=86400000;
const get=(p,f)=>fs.existsSync(p)?readJSON(p,100000000):f;
export function controlPaths(root){return {gate:root+'/control/browser-safety.json',quota:root+'/control/threads-quota.json',cursors:root+'/control/threads-query-windows.json'};}

// Rolling 24h quota ledger. Only queries that returned results count (Meta's rule).
export function quotaStatus(file,budget,now=Date.now()){
 const q=get(file,{used:[]}),used=(q.used??[]).filter(x=>now-Date.parse(x.at)<DAY);
 return {budget,used_24h:used.length,remaining:Math.max(0,budget-used.length)};
}
export function recordQuota(file,entries,now=Date.now()){
 if(!entries.length)return;
 locked(file,()=>{const q=get(file,{used:[]});const keep=(q.used??[]).filter(x=>now-Date.parse(x.at)<DAY);atomic(file,{used:[...keep,...entries]});});
}
export function windowFor(cursors,label,{now,lookbackHours,overlapHours}){
 const last=Date.parse(cursors[label]?.last_complete_observed_at??'');
 const since=Number.isFinite(last)?last-overlapHours*3600000:now-lookbackHours*3600000;
 return {since:Math.floor(Math.max(since,now-7*DAY)/1000),until:Math.floor((now-60000)/1000)};
}

async function graphGet({base,token,pathName,params={},fetcher,timeoutMs}){
 const u=new URL(apiBase(base)+pathName);for(const [k,v]of Object.entries(params))u.searchParams.set(k,v);u.searchParams.set('access_token',token);
 const ctrl=new AbortController(),t=setTimeout(()=>ctrl.abort(),timeoutMs);
 try{const res=await fetcher(u.toString(),{headers:{accept:'application/json'},signal:ctrl.signal});const text=await res.text();let body=null;try{body=JSON.parse(text);}catch{}return {status:res.status,body};}
 catch(e){return {status:0,body:null,error:e.name==='AbortError'?'timeout':'network'};}
 finally{clearTimeout(t);}
}

export async function checkAccess({token=process.env.THREADS_ACCESS_TOKEN,collector=loadCollector(),fetcher=fetch}={}){
 if(!token)throw Error('Set THREADS_ACCESS_TOKEN (never paste it into chat or commit it)');
 const r=await graphGet({base:collector.api_base,token,pathName:'/me',params:{fields:'id,username'},fetcher,timeoutMs:collector.request_timeout_ms});
 if(r.status===200&&r.body?.username)return {ok:true,username:r.body.username,note:'Token works. Keyword search returns public posts only after Meta approves threads_keyword_search for your app; before that it returns only this account\'s own posts, which the collector excludes.'};
 const c=r.status?classifyError(r):{kind:'failed',detail:r.error};
 return {ok:false,status:r.status,classification:c};
}

export async function cycle({root=DEFAULT_ROOT,token=process.env.THREADS_ACCESS_TOKEN,queries=loadQueries(),collector=loadCollector(),fetcher=fetch,sleep=ms=>new Promise(r=>setTimeout(r,ms)),jitter,now=()=>Date.now(),log=()=>{}}={}){
 if(!token)throw Error('Set THREADS_ACCESS_TOKEN (never paste it into chat or commit it)');
 for(const [k,lo,hi]of [['limit_per_page',1,100],['max_pages_per_query',1,10],['request_gap_ms',1000,60000],['daily_query_budget',1,2200],['max_consecutive_failures',1,10]])
  if(!Number.isInteger(collector[k])||collector[k]<lo||collector[k]>hi)throw Error(`collector.${k} must be ${lo}-${hi}`);
 const c=controlPaths(root);
 if(!fs.existsSync(root+'/state.json')){fs.mkdirSync(root,{recursive:true});atomic(root+'/state.json',emptyState());}
 const gate=locked(c.gate,()=>decision(get(c.gate,{}),now()));
 if(!gate.allowed)throw Error('Access gate is paused ('+gate.reason+'). A person must review and clear it in '+c.gate+'; the collector never clears it.');
 const quota=quotaStatus(c.quota,collector.daily_query_budget,now());
 const worst=queries.length*collector.max_pages_per_query;
 if(quota.remaining<worst)throw Error(`Quota guard: ${quota.remaining} searches left in rolling 24h budget, this cycle may use up to ${worst}. Wait or lower scope.`);

 // Identify the token owner so their own posts are excluded (and so a non-approved app is detectable).
 const me=await graphGet({base:collector.api_base,token,pathName:'/me',params:{fields:'username'},fetcher,timeoutMs:collector.request_timeout_ms});
 if(me.status!==200||!me.body?.username){
  const cl=me.status?classifyError(me):{kind:'failed',detail:me.error};
  if(cl.kind==='blocked'){blockGate(c.gate,cl.category,cl.detail);throw Error('Token check blocked: '+cl.category+' ('+cl.detail+'). Gate paused for human review.');}
  throw Error('Token check failed: '+(cl.detail??'unknown')+'. No search performed.');
 }
 const owner=me.body.username;

 const lc=threadsLifecycle({root,queries,collector,jitter});
 const pre=await lc.preflight();log({step:'preflight',...pre});
 const started=await lc.begin();log({step:'begin',run_id:started.run_id});
 const cursors=get(c.cursors,{}),byLabel=new Map(queries.map(q=>[q.label,q]));
 const stats={excluded_own_posts:0,api_items:0,without_text:0,stopped_early:null};
 let consecutive=0,first=true;
 for(const label of started.queries){
  const q=byLabel.get(label);
  if(!first)await sleep(collector.request_gap_ms);first=false;
  const g=locked(c.gate,()=>decision(get(c.gate,{}),now()));
  if(!g.allowed){stats.stopped_early='gate paused: '+g.reason;break;}
  const w=windowFor(cursors,label,{now:now(),lookbackHours:collector.first_run_lookback_hours,overlapHours:collector.overlap_hours});
  const res=await searchQuery({base:collector.api_base,token,fetcher,sleep,gapMs:collector.request_gap_ms,timeoutMs:collector.request_timeout_ms,maxPages:collector.max_pages_per_query,
   params:{q:q.q,search_type:q.search_type,search_mode:q.search_mode,media_type:q.media_type,since:w.since,until:w.until,limit:collector.limit_per_page,fields:collector.fields}});
  const observed_at=new Date(now()).toISOString();
  stats.api_items+=res.items.length;
  const mapped=toCards(res.items,{ownerUsername:owner});stats.excluded_own_posts+=mapped.excluded_own_posts;stats.without_text+=mapped.without_text;
  const reasons=[];
  if(res.status==='complete_capped')reasons.push('page cap reached; more results available beyond this bounded scope');
  if(mapped.excluded_own_posts)reasons.push(mapped.excluded_own_posts+' result(s) were the token owner\'s own posts and were excluded');
  if(mapped.without_text)reasons.push(mapped.without_text+' result(s) had no text (image/video only); retained as unreadable, needs manual review');
  if(res.reason)reasons.push(res.reason);
  const status=res.status==='blocked'?'blocked':res.status==='failed'?'failed':res.status==='partial'||mapped.without_text?'partial':'complete';
  const raw={query:label,observed_at,cards:mapped.cards.slice(0,collector.limit_per_page*collector.max_pages_per_query),status,
   zero_results_confirmed:(res.status==='complete'||res.status==='complete_capped')&&!mapped.cards.length,
   reason:(reasons.join('; ')+(res.status!=='blocked'&&res.status!=='failed'&&!res.items.length?' Empty API result: no matches, or Meta withheld results for a keyword it deems sensitive.':'')).trim()};
  lc.checkpoint(raw);
  const counted=res.requests.filter(r=>r.result==='ok'&&r.count>0).map(r=>({at:r.at,query:label}));recordQuota(c.quota,counted,now());
  log({step:'query',query:label,status,items:res.items.length,kept:mapped.cards.length,pages:res.pages});
  if(status==='complete')cursors[label]={last_complete_observed_at:observed_at};
  if(res.status==='blocked'){blockGate(c.gate,res.category,res.reason);stats.stopped_early='restriction: '+res.category+' ('+res.reason+'); gate paused for human review';break;}
  consecutive=res.status==='failed'?consecutive+1:0;
  if(consecutive>=collector.max_consecutive_failures){stats.stopped_early=consecutive+' consecutive failed queries; stopping this cycle without retry';break;}
 }
 atomic(c.cursors,cursors);
 const plan=lc.translationPlan();
 const summary=lc.finalize({translations:[]});
 const warnings=[];
 if(stats.api_items>0&&stats.excluded_own_posts===stats.api_items)warnings.push('Every search result belonged to the token owner. Your app is most likely not yet approved for threads_keyword_search, so Meta only searches your own posts. Request the permission in App Review before relying on this collector.');
 if(stats.stopped_early)warnings.push('Stopped early: '+stats.stopped_early);
 const out={...summary,items:undefined,collector:{owner_posts_excluded:stats.excluded_own_posts,api_items:stats.api_items,results_without_text:stats.without_text,translation_items_pending:plan.items.length,quota:quotaStatus(c.quota,collector.daily_query_budget,now())},warnings};
 atomic(root+'/runs/'+summary.run_id+'.collector.json',out);
 return out;
}

export function status({root=DEFAULT_ROOT,collector=loadCollector()}={}){
 const c=controlPaths(root);
 const latest=get(root+'/control/latest-run-delta.json',null);
 return {gate:decision(get(c.gate,{}),Date.now()),gate_detail:get(c.gate,{}),quota:quotaStatus(c.quota,collector.daily_query_budget),latest_run:latest?{run_id:latest.run_id,status:latest.status,ended_at:latest.ended_at,counts:latest.counts}:null};
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [cmd,...flags]=process.argv.slice(2);
 (async()=>{
  try{
   let out;
   if(cmd==='check-access')out=await checkAccess();
   else if(cmd==='cycle')out=await cycle({jitter:flags.includes('--no-jitter')?{draw:()=>0}:undefined,log:x=>console.error(JSON.stringify(x))});
   else if(cmd==='status')out=status();
   else throw Error('Use: check-access | cycle [--no-jitter] | status');
   console.log(JSON.stringify(out,null,2));
   if(out?.warnings?.length)process.exitCode=3;
  }catch(e){console.error(e.message);process.exitCode=1;}
 })();
}
