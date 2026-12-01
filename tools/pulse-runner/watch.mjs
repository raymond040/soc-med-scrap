#!/usr/bin/env node
// Watches the capture inbox and imports every new PULSE capture automatically. No AI, no prompts.
// Usage: node tools/pulse-runner/watch.mjs [--inbox <dir>] [--once]
//   --inbox  folder the extension saves into (default: <your Downloads>/pulse-captures)
//   --once   import whatever is waiting, then exit (for Task Scheduler)
// Each file is imported once (tracked by content hash), then moved to captures/ in the repo (git-ignored).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const HERE=path.dirname(fileURLToPath(import.meta.url)),REPO=path.resolve(HERE,'../..');
const args=process.argv.slice(2),opt=k=>{const i=args.indexOf(k);return i>=0?args[i+1]:null;};
const INBOX=path.resolve(opt('--inbox')??path.join(os.homedir(),'Downloads','pulse-captures'));
const ARCHIVE=REPO+'/captures',LEDGER=ARCHIVE+'/imported.json',LOCK=ARCHIVE+'/.watch.lock',ONCE=args.includes('--once');
fs.mkdirSync(INBOX,{recursive:true});fs.mkdirSync(ARCHIVE,{recursive:true});
const log=m=>console.log(new Date().toLocaleString('en-GB',{timeZone:'Asia/Kuala_Lumpur'})+'  '+m);
const ledger=()=>fs.existsSync(LEDGER)?JSON.parse(fs.readFileSync(LEDGER,'utf8')):{imported:{},failed:{}};
const saveLedger=l=>{fs.writeFileSync(LEDGER+'.tmp',JSON.stringify(l,null,1));fs.renameSync(LEDGER+'.tmp',LEDGER);};

// One watcher at a time (two importers on the same master would corrupt the ledger of runs).
if(fs.existsSync(LOCK)){const pid=Number(fs.readFileSync(LOCK,'utf8'));let alive=false;try{process.kill(pid,0);alive=true;}catch{}
 if(alive){log('Another watcher is already running (pid '+pid+'). Exiting.');process.exit(0);}}
fs.writeFileSync(LOCK,String(process.pid));
const release=()=>{try{if(fs.readFileSync(LOCK,'utf8')===String(process.pid))fs.unlinkSync(LOCK);}catch{}};
process.on('exit',release);process.on('SIGINT',()=>process.exit(0));process.on('SIGTERM',()=>process.exit(0));

const sizes=new Map();let busy=false;
function tick(){
 if(busy)return;busy=true;
 try{
  const l=ledger();
  const files=fs.readdirSync(INBOX).filter(f=>/^pulse-capture-.*\.json$/.test(f)).sort();
  for(const f of files){
   const fp=path.join(INBOX,f),size=fs.statSync(fp).size;
   if(sizes.get(fp)!==size&&!ONCE){sizes.set(fp,size);continue;} // wait until the file stops growing
   const hash=crypto.createHash('sha256').update(fs.readFileSync(fp)).digest('hex');
   if(l.imported[hash]){fs.renameSync(fp,path.join(ARCHIVE,'duplicate-'+f));log('Already imported, archived: '+f);continue;}
   if(l.failed[hash]&&!args.includes('--retry-failed'))continue;
   log('Importing '+f+' …');
   const out=REPO+'/reports/'+f.replace(/^pulse-capture-|\.json$/g,'');
   const r=spawnSync(process.execPath,[HERE+'/ingest.mjs',fp,'--out',out],{encoding:'utf8',maxBuffer:64*1024*1024});
   if(r.status===0){
    fs.renameSync(fp,path.join(ARCHIVE,f));l.imported[hash]={file:f,at:new Date().toISOString(),report:out};saveLedger(l);
    log('Imported. Repository (all posts): '+path.join(REPO,'repository','PULSE_repository.html')+' | This scan: '+out);
   }else{
    const msg=((r.stderr||'')+(r.stdout||'')).trim().split('\n').filter(x=>/Error|error|refuse|open/.test(x)).slice(-1)[0]||('exit '+r.status);
    l.failed[hash]={file:f,at:new Date().toISOString(),error:msg};saveLedger(l);
    log('FAILED '+f+': '+msg+'  (file left in the inbox; fix the cause, then run with --retry-failed)');
   }
  }
 }catch(e){log('Watcher error: '+e.message);}
 finally{busy=false;}
}
log('PULSE watcher. Inbox: '+INBOX);
log('Each new capture JSON here is imported within ~15 s, then moved to '+ARCHIVE+'.');
log('Open '+path.join(REPO,'repository','PULSE_repository.html')+' for all posts.'+(ONCE?' (single pass)':' Leave this window open. Ctrl+C to stop.'));
tick();
if(!ONCE)setInterval(tick,15000);
