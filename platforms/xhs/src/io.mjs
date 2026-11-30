import fs from 'node:fs';
import path from 'node:path';
export function readJSON(file,maxBytes=20000000){const stat=fs.statSync(file);if(stat.size>maxBytes)throw Error('Input exceeds maximum bytes');return JSON.parse(fs.readFileSync(file,'utf8'));}
export function atomic(file,data){fs.mkdirSync(path.dirname(path.resolve(file)),{recursive:true});const temp=file+'.'+process.pid+'.tmp';fs.writeFileSync(temp,typeof data==='string'?data:JSON.stringify(data,null,2),{mode:0o600});fs.renameSync(temp,file);}
export function locked(file,fn){
 fs.mkdirSync(path.dirname(path.resolve(file)),{recursive:true});
 const lock=file+'.lock';let fd;
 try{fd=fs.openSync(lock,'wx',0o600);}catch(e){if(e.code==='EEXIST')throw Error('State is locked; check active process before manually removing a stale .lock file');throw e;}
 try{fs.writeFileSync(fd,String(process.pid));return fn();}finally{fs.closeSync(fd);fs.unlinkSync(lock);}
}
export function parseCSV(text){
 const out=[];let row=[],cell='',q=false;
 for(let i=0;i<text.length;i++){
  const c=text[i];if(c==='"'){if(q&&text[i+1]==='"'){cell+='"';i++;}else if(q||cell==='')q=!q;else cell+=c;}
  else if(c===','&&!q){row.push(cell);cell='';}
  else if((c==='\n'||c==='\r')&&!q){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);out.push(row);row=[];cell='';}
  else cell+=c;
 }
 if(q)throw Error('Unclosed CSV quoted field');if(row.length||cell!==''){row.push(cell);out.push(row);}
 if(!out.length)return [];
 const headers=out.shift().map((s,i)=>i===0?s.replace(/^\uFEFF/,''):s);
 if(new Set(headers).size!==headers.length)throw Error('Duplicate CSV headers');
 return out.filter(r=>r.some(Boolean)).map((r,i)=>{if(r.length>headers.length)throw Error('Too many CSV cells at row '+(i+2));return Object.fromEntries(headers.map((h,j)=>[h,r[j]??'']));});
}
export function loadBatch(file,maxBytes){
 if(fs.statSync(file).size>maxBytes)throw Error('Input exceeds maximum bytes');
 const text=fs.readFileSync(file,'utf8');let data;
 if(file.endsWith('.csv'))return {records:parseCSV(text)};
 if(file.endsWith('.jsonl'))return {records:text.split(/\r?\n/).filter(x=>x.trim()).map(JSON.parse)};
 data=JSON.parse(text);
 if(Array.isArray(data))return {records:data};
 if(Array.isArray(data.records))return data;
 // Accept the exact bounded Google Sheets batchGet output. Select XHS, never the first arbitrary tab.
 const range=data.valueRanges?.find(r=>/^'?XHS Output'?\!/.test(r.range));
 const rows=range?.values??(Array.isArray(data.values)?data.values:null);
 if(rows){const [head,...body]=rows;if(!head?.includes('Post Link')||!head.includes('Post Content (Ori)'))throw Error('Expected XHS Output headers');return {records:body.filter(r=>r.some(Boolean)).map(r=>({...Object.fromEntries(head.map((h,i)=>[h,r[i]??''])),source:'existing_sheet'}))};}
 throw Error('Expected records array, CSV, JSONL, or XHS Sheets values response');
}
export const escapeHTML=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function csv(rows){return rows.map(row=>row.map(x=>{let s=String(x??'');if(/^[\s\u0000-\u001f]*[=+@-]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';}).join(',')).join('\r\n');}
