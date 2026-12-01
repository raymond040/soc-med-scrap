#!/usr/bin/env node
// Builds the all-platform repository from each platform's master state (one record per post, repeats merged):
//   <out>/PULSE_repository.html  self-contained, filterable dashboard (works offline, light/dark)
//   <out>/PULSE_repository.csv   same records for Excel / Sheets
// Usage: node tools/pulse-runner/build-repository.mjs [--data <dir>] [--out <dir>] [--latest-report <path>]
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {readJSON} from '../../packages/core/src/io.mjs';
import {handlingRecommendation,handlingLabels} from '../../packages/core/src/handling.mjs';
import {compactPublication} from '../../packages/core/src/presentation.mjs';
import {sourceLinks} from '../../packages/core/src/source-links.mjs';

const HERE=path.dirname(fileURLToPath(import.meta.url)),REPO=path.resolve(HERE,'../..');
const args=process.argv.slice(2),opt=k=>{const i=args.indexOf(k);return i>=0?args[i+1]:null;};
const DATA=path.resolve(opt('--data')??REPO+'/platforms'),OUT=path.resolve(opt('--out')??REPO+'/repository');
const LABEL={xhs:'XHS',threads:'Threads',x:'X',tiktok:'TikTok',youtube:'YouTube'};
const PRIO={P0:0,P1:1,P2:2,P3:3};

// latest: {platform: run_id} of the most recent capture file. Only posts first imported by THAT run count as new;
// platforms absent from the latest capture contribute no "new" posts.
export function collect(dataDir=DATA,latest=null){
 const rows=[];let lastScan=null;
 for(const p of Object.keys(LABEL)){
  const f=dataDir+'/'+p+'-live/state.json';if(!fs.existsSync(f))continue;
  const st=readJSON(f,500000000),ingests=st.ingestions??[];
  const runId=latest?latest[p]:undefined,ing=runId?ingests.find(i=>i.run_id===runId):null,last=ing?.at??null;
  if(last&&(!lastScan||last>lastScan))lastScan=last;
  for(const post of Object.values(st.posts)){
   const a=post.analysis??{},h=handlingRecommendation(post),pub=compactPublication(post.latest);
   rows.push({platform:LABEL[p],id:post.id,url:sourceLinks(post.latest).direct??post.latest.url,
    first_seen:post.first_seen,last_seen:post.last_seen,times_seen:(post.observations??[]).length,
    new_in_latest_scan:!!last&&Date.parse(post.imported_at)>=Date.parse(last)-5000,
    priority:a.priority??'',topic:a.operational_topic??'',market:a.market??'',handling:handlingLabels[h.decision],handling_reason:h.reason??'',
    status:post.workflow?.status??'',owner:post.workflow?.owner??'',published:pub.text,likes:post.latest.likes??'',
    query:post.latest.query??'',text:post.latest.text??'',english:post.translation_en?.text??''});
  }
 }
 rows.sort((x,y)=>(PRIO[x.priority]??9)-(PRIO[y.priority]??9)||String(y.last_seen).localeCompare(String(x.last_seen)));
 return {rows,lastScan};
}

function page({rows,lastScan},latestReport){
 const data=JSON.stringify(rows).replace(/</g,'\\u003c');
 return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>PULSE · Repository</title><style>
:root{--bg:#fff;--fg:#1a1a1a;--mute:#666;--line:#e3e3e3;--head:#1f3864;--headfg:#fff;--chip:#eef2fb;--p0:#b00020;--p1:#c25700;--p2:#8a6d00;--link:#0b57d0}
@media (prefers-color-scheme: dark){:root{color-scheme:dark;--bg:#141414;--fg:#eaeaea;--mute:#a0a0a0;--line:#333;--head:#2b4a80;--headfg:#fff;--chip:#22304d;--p0:#ff6b7a;--p1:#ffa463;--p2:#e6c84f;--link:#8ab4ff}}
body{font-family:Arial,system-ui,sans-serif;background:var(--bg);color:var(--fg);margin:0;padding:20px;line-height:1.4}
h1{margin:0 0 4px}.mute{color:var(--mute);font-size:13px}.bar{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0;align-items:center}
select,input{font-size:14px;padding:6px 8px;background:var(--bg);color:var(--fg);border:1px solid var(--line);border-radius:4px}input[type=search]{min-width:260px}
.kpis{display:flex;flex-wrap:wrap;gap:10px;margin:10px 0}.kpi{background:var(--chip);border-radius:6px;padding:8px 12px}.kpi b{display:block;font-size:20px}
.wrap{overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:13px}th{background:var(--head);color:var(--headfg);text-align:left;position:sticky;top:0;cursor:pointer;white-space:nowrap}
th,td{padding:6px 8px;border-bottom:1px solid var(--line);vertical-align:top}td.t{min-width:340px;max-width:620px}.P0{color:var(--p0);font-weight:bold}.P1{color:var(--p1);font-weight:bold}.P2{color:var(--p2);font-weight:bold}
a{color:var(--link)}.new{background:var(--chip);border-radius:3px;padding:1px 5px;font-size:11px}.en{color:var(--mute);margin-top:4px}button{font-size:14px;padding:6px 10px;cursor:pointer}
</style></head><body>
<h1>PULSE · Repository</h1>
<p class="mute">Every post ever captured across platforms, one row per post (repeats merged). Last scan imported: ${lastScan?new Date(lastScan).toLocaleString('en-GB',{timeZone:'Asia/Kuala_Lumpur'})+' MYT':'—'}.${latestReport?` <a href="${latestReport}">Latest scan report</a>.`:''} Triage is unvalidated rules; allegations are unverified.</p>
<div class="kpis" id="kpis"></div>
<div class="bar">
<input type="search" id="q" placeholder="Search text, link, query…">
<select id="platform"><option value="">All platforms</option></select>
<select id="priority"><option value="">All priorities</option><option>P0</option><option>P1</option><option>P2</option><option>P3</option></select>
<select id="handling"><option value="">All handling</option></select>
<select id="market"><option value="">All markets</option></select>
<label><input type="checkbox" id="onlynew"> New in latest scan</label>
<button id="export">Download filtered CSV</button>
</div>
<p class="mute" id="count"></p>
<div class="wrap"><table><thead><tr><th data-k="priority">Priority</th><th data-k="platform">Platform</th><th data-k="handling">Handling</th><th data-k="market">Market</th><th data-k="topic">Topic</th><th data-k="published">Published</th><th data-k="last_seen">Last seen</th><th data-k="times_seen">Seen</th><th data-k="likes">Likes</th><th>Post</th></tr></thead><tbody id="rows"></tbody></table></div>
<script>
const D=${data};
const $=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const fill=(id,k)=>[...new Set(D.map(r=>r[k]).filter(Boolean))].sort().forEach(v=>$(id).insertAdjacentHTML('beforeend','<option>'+esc(v)+'</option>'));
fill('platform','platform');fill('handling','handling');fill('market','market');
let sortK=null,sortDir=1;
const fmt=t=>t?new Date(t).toLocaleString('en-GB',{timeZone:'Asia/Kuala_Lumpur',day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'}):'';
function filtered(){const q=$('q').value.toLowerCase();return D.filter(r=>(!$('platform').value||r.platform===$('platform').value)&&(!$('priority').value||r.priority===$('priority').value)&&(!$('handling').value||r.handling===$('handling').value)&&(!$('market').value||r.market===$('market').value)&&(!$('onlynew').checked||r.new_in_latest_scan)&&(!q||(r.text+' '+r.english+' '+r.url+' '+r.query).toLowerCase().includes(q)));}
function render(){
 let rs=filtered();if(sortK)rs=[...rs].sort((a,b)=>String(a[sortK]).localeCompare(String(b[sortK]),undefined,{numeric:true})*sortDir);
 const k=(l,v)=>'<div class="kpi">'+l+'<b>'+v+'</b></div>';
 $('kpis').innerHTML=k('Posts',rs.length)+k('Needs handling',rs.filter(r=>r.handling==='Needs handling').length)+k('P0–P2',rs.filter(r=>/P[012]/.test(r.priority)).length)+k('New in latest scan',rs.filter(r=>r.new_in_latest_scan).length)+k('Malaysia',rs.filter(r=>r.market==='MY').length);
 $('count').textContent='Showing '+Math.min(rs.length,500)+' of '+rs.length+(rs.length>500?' (narrow the filters to see the rest, or download CSV)':'');
 $('rows').innerHTML=rs.slice(0,500).map(r=>'<tr><td class="'+esc(r.priority)+'">'+esc(r.priority)+'</td><td>'+esc(r.platform)+'</td><td title="'+esc(r.handling_reason)+'">'+esc(r.handling)+'</td><td>'+esc(r.market)+'</td><td>'+esc(r.topic)+'</td><td>'+esc(r.published)+'</td><td>'+fmt(r.last_seen)+'</td><td>'+esc(r.times_seen)+'</td><td>'+esc(r.likes)+'</td><td class="t">'+(r.new_in_latest_scan?'<span class="new">NEW</span> ':'')+esc(r.text.slice(0,400))+(r.english&&r.english!==r.text?'<div class="en">'+esc(r.english.slice(0,400))+'</div>':'')+' <a href="'+esc(r.url)+'" target="_blank" rel="noopener">open</a></td></tr>').join('');
}
for(const id of ['q','platform','priority','handling','market','onlynew'])$(id).addEventListener('input',render);
document.querySelectorAll('th[data-k]').forEach(th=>th.onclick=()=>{const k=th.dataset.k;sortDir=sortK===k?-sortDir:1;sortK=k;render();});
$('export').onclick=()=>{const cols=Object.keys(D[0]||{});const line=v=>'"'+String(v??'').replace(/"/g,'""')+'"';const csv=[cols.join(',')].concat(filtered().map(r=>cols.map(c=>line(r[c])).join(','))).join('\\n');const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\\ufeff'+csv],{type:'text/csv'}));a.download='pulse-repository-filtered.csv';a.click();};
render();
</script></body></html>`;
}

export function buildRepository({dataDir=DATA,outDir=OUT,latestReport=null,latestRuns=null}={}){
 fs.mkdirSync(outDir,{recursive:true});
 const lf=outDir+'/latest-scan.json';
 if(latestRuns)fs.writeFileSync(lf,JSON.stringify({runs:latestRuns,report:latestReport},null,1));
 const saved=fs.existsSync(lf)?JSON.parse(fs.readFileSync(lf,'utf8')):{};
 latestRuns??=saved.runs??null;latestReport??=saved.report??null;
 const r=collect(dataDir,latestRuns);
 fs.writeFileSync(outDir+'/PULSE_repository.html',page(r,latestReport?path.relative(outDir,latestReport).replace(/\\/g,'/'):null));
 const cols=Object.keys(r.rows[0]??{platform:''});
 fs.writeFileSync(outDir+'/PULSE_repository.csv','\ufeff'+[cols.join(',')].concat(r.rows.map(x=>cols.map(c=>'"'+String(x[c]??'').replace(/"/g,'""')+'"').join(','))).join('\n'));
 return {posts:r.rows.length,outDir};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const res=buildRepository({latestReport:opt('--latest-report')});console.log('Repository: '+res.posts+' posts -> '+res.outDir);
}
