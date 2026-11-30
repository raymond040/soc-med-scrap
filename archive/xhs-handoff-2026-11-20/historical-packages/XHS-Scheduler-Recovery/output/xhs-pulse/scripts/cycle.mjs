// A complete repeatable cycle over the EXISTING scraper's XHS Output sheet.
// It does not collect additional XHS posts that the upstream scraper did not find.
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {main} from '../src/cli.mjs';
const [spreadsheet,state,out]=process.argv.slice(2);
if(!spreadsheet||!state||!out){console.error('Usage: node scripts/cycle.mjs SPREADSHEET_ID data/state.json data/report');process.exit(1);}
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const mode=fs.existsSync(state)?'live':'backfill';
const dir=path.dirname(path.resolve(state));fs.mkdirSync(dir,{recursive:true});
const raw=path.join(dir,'sheet-export-'+process.pid+'.json');
const r=spawnSync(process.execPath,[root+'/scripts/pull-sheet.mjs',spreadsheet,raw],{stdio:'inherit'});
if(r.error||r.status!==0){console.error('Source pull failed; prior state/report left intact. Inspect authorization or upstream source.');process.exit(1);}
try{await main(['ingest','--input',raw,'--state',state,'--out',out,'--mode',mode]);}finally{if(fs.existsSync(raw))fs.unlinkSync(raw);}
console.log('Cycle completed: '+mode+'. No alert messages sent.');
