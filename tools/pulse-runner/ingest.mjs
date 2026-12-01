#!/usr/bin/env node
// Turns a PULSE Runner capture file into finalized runs and every report. Deterministic; no AI.
// Usage: node tools/pulse-runner/ingest.mjs <pulse-capture-*.json> [--out <dir>] [--data <dir>]
//   --data  where each platform's master lives (default: platforms/<name>-live, git-ignored). Reused across runs,
//           so repeat posts are recognised as unchanged and only new/changed posts are highlighted.
//   --out   where the deliverables go (default: reports/<capture start time>)
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {readJSON,atomic} from '../../packages/core/src/io.mjs';
import {emptyState,canonical} from '../../packages/core/src/core.mjs';
import {createBrowserLane} from '../../packages/core/scripts/browser-lane.mjs';
import {handlingRecommendation,handlingLabels} from '../../packages/core/src/handling.mjs';
import {compactPublication} from '../../packages/core/src/presentation.mjs';
import {sourceLinks} from '../../packages/core/src/source-links.mjs';
import {browserLifecycle} from '../../platforms/threads/scripts/browser-lane.mjs';
import {buildQueries,mustMatch,CFG,MODES} from './queries.mjs';
import {buildRepository} from './build-repository.mjs';

const HERE=path.dirname(fileURLToPath(import.meta.url)),REPO=path.resolve(HERE,'../..');
const args=process.argv.slice(2),file=args.find(a=>!a.startsWith('--')),opt=k=>{const i=args.indexOf(k);return i>=0?args[i+1]:null;};
if(!file)throw Error('Usage: node tools/pulse-runner/ingest.mjs <pulse-capture-*.json> [--out dir] [--data dir]');
const cap=readJSON(file,200000000);
if(cap.schema!=='pulse-capture-1'||!Array.isArray(cap.items))throw Error('Not a PULSE Runner capture file');
const must=mustMatch(),mode=cap.mode??'sweep';
if(!MODES.includes(mode))throw Error('Unknown run mode in capture file: '+mode);
if(cap.config_version&&cap.config_version!==CFG.version)console.warn('Capture was made with search list '+cap.config_version+'; current list is '+CFG.version+'. Searches not in the current list are skipped.');
const anchorName=Object.fromEntries(CFG.anchors.map(a=>[a.id,'Anchor: '+a.q]));anchorName['all (OR)']='All anchors (X OR search)';
const DATA=path.resolve(opt('--data')??REPO+'/platforms');
const OUT=path.resolve(opt('--out')??REPO+'/reports/'+String(cap.started_at||new Date().toISOString()).replace(/[:.]/g,'-'));
fs.mkdirSync(OUT,{recursive:true});
const result={};
for(const p of ['threads','x','tiktok','youtube']){
 const items=cap.items.filter(i=>i.platform===p);
 if(!items.length)continue;
 const Q=buildQueries(p,mode).map(q=>({label:q.label,q:q.q,search_mode:'KEYWORD',style:anchorName[q.anchor]??q.anchor,category:q.category}));
 const styleOf=new Map(Q.map(q=>[q.label,q.style]));
 const root=DATA+'/'+p+'-live';
 if(!fs.existsSync(root+'/state.json')){fs.mkdirSync(root,{recursive:true});atomic(root+'/state.json',emptyState());}
 if(fs.existsSync(root+'/control/active-run.json'))throw Error(p+': an earlier run is still open in '+root+' — finalize or inspect it first; nothing was changed');
 const lc=p==='threads'?browserLifecycle({root,queries:Q,jitter:{draw:()=>0}}):createBrowserLane({platform:p,project:REPO+'/platforms/'+p,root,queries:Q,jitter:{draw:()=>0}}).lc;
 await lc.preflight();
 const first=items.map(i=>Date.parse(i.observed_at)).filter(Number.isFinite).sort((a,b)=>a-b)[0];
 const b=await lc.begin({startedAt:new Date(first-1000).toISOString()});
 let dropped=0;
 for(const it of items){
  if(!b.queries.includes(it.query)){console.warn(p+': skipping search not in the current list: '+it.query);continue;}
  const keep=it.cards.filter(c=>must.test(String(c.text||''))),drop=it.cards.length-keep.length;dropped+=drop;
  const status=it.status==='complete'&&!keep.length&&drop?'complete':it.status;
  lc.checkpoint({query:it.query,observed_at:it.observed_at,publication_browser_offset_minutes:it.publication_browser_offset_minutes,cards:keep,status,
   zero_results_confirmed:!!it.zero_results_confirmed||(it.status==='complete'&&!keep.length),
   reason:[it.reason,drop?drop+' of '+it.cards.length+' captured posts dropped: text has no Malaysia anchor (must-match filter; raw capture keeps them).':'','PULSE Runner extension: read-only extractor, fixed pacing, no scrolling.'].filter(Boolean).join(' ')});
 }
 const plan=lc.translationPlan();
 const trFile=opt('--translations')?path.resolve(opt('--translations'),p+'.json'):null;
 const s=lc.finalize({translations:trFile&&fs.existsSync(trFile)?readJSON(trFile):[]});
 // Per-platform deliverables
 const od=OUT+'/'+p;fs.mkdirSync(od,{recursive:true});
 for(const [src,dst] of [['running/dashboard.html','dashboard.html'],['running/tracker.csv','tracker.csv'],['running/digest.md','digest.md'],['runs/'+s.run_id+'.md','run-summary.md']])fs.copyFileSync(root+'/'+src,od+'/'+dst);
 const st=readJSON(root+'/state.json'),obs=readJSON(root+'/runs/'+s.run_id+'.observations.json'),seen=new Map();
 for(const o of obs){const id=canonical(o.url).id;if(!seen.has(id))seen.set(id,new Set());seen.get(id).add(o.query);}
 const before=new Set(Object.keys(readJSON(root+'/runs/'+s.run_id+'.before.json').posts??{}));
 const rows=[...seen].map(([id,qs])=>{const post=st.posts[id],a=post.analysis,h=handlingRecommendation(post),pub=compactPublication(post.latest);
  return {platform:p,id,url:sourceLinks(post.latest).direct??post.latest.url,queries:[...qs],styles:[...new Set([...qs].map(q=>styleOf.get(q)))],new_in_this_run:!before.has(id),
   priority:a.priority,topic:a.operational_topic,market:a.market,sentiment:a.sentiment,handling:h.decision,handling_label:handlingLabels[h.decision],handling_reason:h.reason,
   published:pub.text,likes:post.latest.likes,text:post.latest.text,english:post.translation_en?.text??post.latest.text,synthetic:false};});
 fs.writeFileSync(od+'/run-posts.json',JSON.stringify(rows));
 fs.writeFileSync(od+'/run-queries.json',JSON.stringify(readJSON(root+'/runs/'+s.run_id+'.json').queries.map(q=>({query:q.query,style:styleOf.get(q.query),status:q.status,readable:q.readable_observations??0,reason:q.reason??''}))));
 result[p]={mode,run_id:s.run_id,coverage:s.coverage,counts:s.counts,dropped_by_must_match:dropped,pending_at_finalize:readJSON(root+'/runs/'+s.run_id+'.json').queries.filter(q=>q.status==='pending').map(q=>q.query),translation_items_untranslated:plan.items.length};
 console.log(p.padEnd(8),JSON.stringify(s.coverage),'posts:',rows.length,'dropped by filter:',dropped);
}
fs.writeFileSync(OUT+'/finalize-result.json',JSON.stringify(result,null,1));
// Overall report + workbook need Python 3 with openpyxl. If unavailable, warn and keep going:
// per-platform dashboards and the all-platform repository are built in Node regardless.
let pyOk=false;
for(const [cmd,pre] of process.platform==='win32'?[['python',[]],['py',['-3']],['python3',[]]]:[['python3',[]],['python',[]]]){
 const py=spawnSync(cmd,[...pre,HERE+'/build_report.py',OUT],{stdio:'inherit'});
 if(py.status===0){pyOk=true;break;}
 if(py.error?.code!=='ENOENT'&&py.status!==9009)break;
}
if(!pyOk)console.warn('WARNING: overall report/workbook skipped (needs Python 3 + openpyxl: pip install openpyxl). Dashboards and repository are still built.');
const REPO_OUT=path.resolve(opt('--repository')??REPO+'/repository');
const rep=buildRepository({dataDir:DATA,outDir:REPO_OUT,latestReport:pyOk?path.join(OUT,'PULSE_report.html'):null,latestRuns:Object.fromEntries(Object.entries(result).map(([p,v])=>[p,v.run_id]))});
console.log('\nDone.'+(pyOk?'\n  Scan report:  '+path.join(OUT,'PULSE_report.html')+'\n  Scan workbook: '+path.join(OUT,'PULSE_tracker.xlsx'):'\n  Scan dashboards: '+OUT+' (threads/, x/, tiktok/, youtube/)')+'\n  Repository:   '+path.join(REPO_OUT,'PULSE_repository.html')+' ('+rep.posts+' posts, all platforms, all scans)');
