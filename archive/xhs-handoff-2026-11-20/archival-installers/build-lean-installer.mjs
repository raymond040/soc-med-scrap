import fs from 'node:fs';import path from 'node:path';import zlib from 'node:zlib';import crypto from 'node:crypto';
const project='/workspace/output/xhs-pulse',baseline='/tmp-files/xhs-complete-package-v2-test/output/xhs-pulse',sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const old=JSON.parse(fs.readFileSync('/tmp-files/xhs-lean-before-hashes.json','utf8'));
const names=['scripts/lean-hourly.mjs','tests/lean-hourly.mjs','src/browser-extractor.mjs','src/handling.mjs','src/presentation.mjs','src/run-delta.mjs','docs/LEAN_HOURLY.md','src/report.mjs','scripts/reconcile.mjs'];
function hunks(before,after){const a=before.split('\n'),b=after.split('\n'),dp=Array.from({length:a.length+1},()=>new Uint16Array(b.length+1));for(let i=a.length-1;i>=0;i--)for(let j=b.length-1;j>=0;j--)dp[i][j]=a[i]===b[j]?dp[i+1][j+1]+1:Math.max(dp[i+1][j],dp[i][j+1]);let i=0,j=0,h=null,out=[];while(i<a.length||j<b.length){if(i<a.length&&j<b.length&&a[i]===b[j]){if(h){out.push(h);h=null;}i++;j++;}else{if(!h)h={start:i,count:0,lines:[]};if(j<b.length&&(i===a.length||dp[i][j+1]>=dp[i+1][j]))h.lines.push(b[j++]);else {h.count++;i++;}}}if(h)out.push(h);return out;}
const files=Object.fromEntries(names.map(f=>{const text=fs.readFileSync(project+'/'+f,'utf8');if(!old[f])return [f,{text,after:sha(text)}];const prior=fs.readFileSync(baseline+'/'+f,'utf8');if(sha(prior)!==old[f])throw Error('Baseline mismatch '+f);return [f,{before:old[f],after:sha(text),hunks:hunks(prior,text)}];}));
const required=JSON.parse(fs.readFileSync('/tmp-files/xhs-dependency-manifest.json','utf8')).required;
const data=JSON.stringify({files,required}),encoded=zlib.gzipSync(data,{level:9}).toString('base64');
const script=`import fs from 'node:fs';import path from 'node:path';import zlib from 'node:zlib';import crypto from 'node:crypto';
const root=path.resolve(process.argv[2]??'/workspace/output/xhs-pulse'),sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const payload=zlib.gunzipSync(Buffer.from('${encoded}','base64'));if(sha(payload)!=='${sha(data)}')throw Error('Lean release checksum mismatch');
const {files,required}=JSON.parse(payload),changes=[];
for(const [name,entry]of Object.entries(files)){const f=path.join(root,name),current=fs.existsSync(f)?fs.readFileSync(f,'utf8'):null;if(current!==null&&sha(current)===entry.after)continue;let text=entry.text;if(entry.hunks){if(current===null||sha(current)!==entry.before)throw Error('Unfamiliar source: '+name);const lines=current.split('\\n');for(const h of [...entry.hunks].reverse())lines.splice(h.start,h.count,...h.lines);text=lines.join('\\n');}else if(current!==null)throw Error('Unfamiliar new source: '+name);if(sha(text)!==entry.after)throw Error('Patched source checksum mismatch: '+name);changes.push([name,text]);}
for(const f of required)if(!files[f]&&!fs.existsSync(path.join(root,f)))throw Error('Missing dependency: '+f);
const state=path.resolve(root,'../xhs-live/state.json'),before=sha(fs.readFileSync(state));
const backup=path.resolve(root,'../xhs-live/backups/lean-release-'+new Date().toISOString().replace(/[:.]/g,'-'));
for(const [name,text]of changes){const f=path.join(root,name);if(fs.existsSync(f)){const b=path.join(backup,name);fs.mkdirSync(path.dirname(b),{recursive:true});fs.writeFileSync(b,fs.readFileSync(f));}fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f+'.lean-tmp',text);fs.renameSync(f+'.lean-tmp',f);}
for(const [name,entry]of Object.entries(files))if(sha(fs.readFileSync(path.join(root,name)))!==entry.after)throw Error('Installed source mismatch: '+name);
if(sha(fs.readFileSync(state))!==before)throw Error('Master changed during installation');
console.log(JSON.stringify({release:'lean-hourly-1',changed:changes.length,master_unchanged:true,backup:changes.length?backup:null,dependencies_checked:required.length}));
`;
fs.writeFileSync('/tmp-files/install-xhs-lean.mjs',script);console.log(JSON.stringify({installer_bytes:Buffer.byteLength(script),payload_sha:sha(data),files:names.length}));
