// Run in an environment where gws is already authorized. Does not handle OAuth itself.
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const [id,out]=process.argv.slice(2);
if(!id||!/^[-\w]+$/.test(id)||!out){console.error('Usage: node scripts/pull-sheet.mjs SPREADSHEET_ID /path/to/export.json');process.exit(1);}
const params={spreadsheetId:id,range:"'XHS Output'!A1:M10001"};
const r=spawnSync('gws',['sheets','spreadsheets','values','get','--params',JSON.stringify(params)],{encoding:'utf8',maxBuffer:20000000});
if(r.error||r.status!==0){console.error('GWS read failed. Check OAuth, scope and resource permission using your approved GWS route.');process.exit(1);}
let d;try{d=JSON.parse(r.stdout);}catch{throw Error('GWS did not return complete JSON');}
if(d.error||!Array.isArray(d.values)||!d.values[0]?.includes('Post Link'))throw Error('Unexpected Sheets business result/header');
if(d.values.length>=10001)throw Error('Read hit row cap; redesign bounded pagination before ingesting');
fs.mkdirSync(path.dirname(path.resolve(out)),{recursive:true});fs.writeFileSync(out+'.part',JSON.stringify(d),{mode:0o600});fs.renameSync(out+'.part',out);
console.log(JSON.stringify({rows:d.values.length-1,out,note:'Existing scraper export only; use backfill on first import'}));
