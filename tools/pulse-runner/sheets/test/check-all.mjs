// Full offline check of PULSE.gs in a simulated Apps Script environment (no URL, no fetch, no timers, no Node APIs).
import fs from 'node:fs';import vm from 'node:vm';
const cap=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const {ctx,sheets,post,token}=await import('./mock-run.mjs');
const ok=(c,m)=>{if(!c){console.error('FAIL '+m);process.exitCode=1;}else console.log('ok  '+m);};
const g=k=>vm.runInContext(k,ctx);
ok(typeof g('typeof fetch')==='string'&&g('typeof fetch')==='undefined'&&g('typeof setTimeout')==='undefined'&&g('typeof TextEncoder')==='undefined','environment lacks fetch / setTimeout / TextEncoder like Apps Script');
ok(['Repository','Scans','Threads','X','TikTok','YouTube'].every(t=>sheets[t]),'setup creates all 6 tabs');
ok(/^=IFERROR\(SORT\(FILTER\(Repository!A2:T,Repository!A2:A="TikTok"\),7,TRUE,5,FALSE\),"No TikTok posts yet"\)$/.test(sheets.TikTok.d[1][0]),'per-platform tab formula');
ok(JSON.stringify(post(cap.items[0],'wrong')).includes('bad token'),'wrong token rejected');
const items=['threads','x','tiktok','youtube'].flatMap(p=>cap.items.filter(i=>i.platform===p).slice(0,80));
const a=items.map(i=>post(i)),kept=a.reduce((s,r)=>s+r.kept,0),nw=a.reduce((s,r)=>s+r.new_posts,0);
ok(a.every(r=>r.ok),'every search accepted ('+a.length+')');
ok(kept>0&&nw>0,'posts kept and added: kept '+kept+', new rows '+nw);
for(const p of ['Threads','X','TikTok','YouTube'])ok(sheets.Repository.d.slice(1).some(r=>r[0]===p),p+' posts present in Repository');
const rows=sheets.Repository.d.length-1;
const b=items.map(i=>post(i));
ok(b.reduce((s,r)=>s+r.new_posts,0)===0&&sheets.Repository.d.length-1===rows,'re-sending the same searches adds no rows ('+rows+' rows)');
ok(new Set(sheets.Repository.d.slice(1).map(r=>r[1])).size===rows,'no duplicate post IDs');
ok(sheets.Repository.d.slice(1).every(r=>r.length===20&&r[3] instanceof Date&&r[4] instanceof Date),'rows have 20 columns and real dates');
// team columns are never overwritten
const r0=sheets.Repository.d[1];r0[17]='Assigned';r0[18]=new Date('2026-12-02');r0[19]='note';
const again=cap.items.find(i=>i.platform==='threads'&&i.cards.some(c=>String(c.href).includes(String(r0[1]).split(':')[1])))||items[0];post(again);
ok(r0[17]==='Assigned'&&r0[19]==='note','Status/Owner/Notes kept after updates');
// dashboard data must be serialisable by google.script.run (no Date objects anywhere)
const dd=g('getDashboardData()');const hasDate=JSON.stringify(dd,(k,v)=>v instanceof Date?'__DATE__':v).includes('__DATE__');
ok(!hasDate&&dd.rows.length===rows,'dashboard data has no Date objects and all '+rows+' rows');
ok(g('doGet()').h.includes('google.script.run'),'dashboard page served');
const sc=sheets.Scans.d.slice(1);ok(sc.length===2*items.length+1&&sc.every(r=>r.length===12),'Scans logs every search ('+sc.length+')');
ok(sc.every(r=>!/unreadable/.test(r[11])),'no posts lost to errors (unreadable = 0)');
const noText=sc.slice(1,items.length+1).reduce((n,r)=>n+Number((String(r[11]).match(/(\d+) without text/)||[0,0])[1]),0),empty=items.flatMap(i=>i.cards).filter(c=>!String(c.text||'').trim()).length;
ok(noText===empty,'posts without text reported exactly ('+noText+' = '+empty+' empty cards)');
console.log(process.exitCode?'\nSOME CHECKS FAILED':'\nALL CHECKS PASSED');
