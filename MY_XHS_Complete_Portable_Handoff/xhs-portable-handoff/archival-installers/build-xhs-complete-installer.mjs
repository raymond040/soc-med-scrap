import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
const root='/workspace/output/xhs-pulse';
const {edits}=JSON.parse(fs.readFileSync('/tmp-files/xhs-reporting-patch-manifest.json','utf8'));
const {required}=JSON.parse(fs.readFileSync('/tmp-files/xhs-dependency-manifest.json','utf8'));
const files=Object.fromEntries(['src/run-delta.mjs','tests/run-delta.mjs','extension/capture.js'].map(f=>[f,fs.readFileSync(root+'/'+f,'utf8')]));
const payload=JSON.stringify({files,edits,required});const sha=crypto.createHash('sha256').update(payload).digest('hex'),encoded=zlib.gzipSync(payload).toString('base64');
const script=`import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
const root=path.resolve(process.argv[2]??'/workspace/output/xhs-pulse');
const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
const text=zlib.gunzipSync(Buffer.from('${encoded}','base64')).toString('utf8');
if(digest(text)!=='${sha}')throw Error('Patch integrity mismatch');
const {files,edits,required}=JSON.parse(text),planned=new Map();
for(const [name,blocks]of Object.entries(edits)){
 const target=path.join(root,name);let content=fs.readFileSync(target,'utf8');
 for(const [oldText,newText]of blocks){if(content.includes(newText))continue;if(content.split(oldText).length!==2)throw Error('Patch precondition mismatch: '+name);content=content.replace(oldText,newText);}
 planned.set(target,content);
}
for(const [name,content]of Object.entries(files)){
 const target=path.join(root,name);
 if(fs.existsSync(target)&&fs.readFileSync(target,'utf8')!==content)throw Error('Existing different source; inspect before replacing '+name);
 planned.set(target,content);
}
// Preflight the complete static import graph and runtime-read fixtures BEFORE changes.
const missing=required.filter(f=>!planned.has(path.join(root,f))&&!fs.existsSync(path.join(root,f)));
if(missing.length)throw Error('Missing runtime/test dependencies: '+missing.join(', '));
const backup=path.resolve(root,'../xhs-live/backups/reporting-fix-'+new Date().toISOString().replace(/[:.]/g,'-'));
let changed=0;
for(const [target,content]of planned){
 if(fs.existsSync(target)&&fs.readFileSync(target,'utf8')===content)continue;
 if(fs.existsSync(target)){const dst=path.join(backup,path.relative(root,target));fs.mkdirSync(path.dirname(dst),{recursive:true});fs.writeFileSync(dst,fs.readFileSync(target));}
 fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target+'.reportfix-tmp',content);fs.renameSync(target+'.reportfix-tmp',target);changed++;
}
for(const [target,content]of planned)if(fs.readFileSync(target,'utf8')!==content)throw Error('Installed source verification failed: '+target);
for(const f of required)if(!fs.existsSync(path.join(root,f)))throw Error('Missing installed dependency: '+f);
console.log(JSON.stringify({patch:'hourly-run-delta-v2-complete-dependencies',changed,backup:changed?backup:null,dependencies_checked:required.length,capture_helper_sha256:digest(fs.readFileSync(path.join(root,'extension/capture.js'))),master_state_modified:false,browser_extension_installed:false}));
`;
fs.writeFileSync('/tmp-files/install-xhs-reporting-fix-v2.mjs',script);
console.log(JSON.stringify({payload_sha256:sha,installer_bytes:Buffer.byteLength(script),dependencies:required.length,exact_capture_source_included:true}));
