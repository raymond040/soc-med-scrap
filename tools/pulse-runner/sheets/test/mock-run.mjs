// Runs PULSE.gs inside a simulated Apps Script environment. Offline; not a substitute for one live check in Google.
import fs from 'node:fs';import vm from 'node:vm';import crypto from 'node:crypto';
const sheets={};
function Sheet(name){const d=[];return {name,d,getLastRow:()=>d.length,getRange(r,c,nr=1,nc=1){return {getValues:()=>Array.from({length:nr},(_,i)=>Array.from({length:nc},(_,j)=>(d[r-1+i]??[])[c-1+j]??'')),setValues(v){v.forEach((row,i)=>{d[r-1+i]??=[];row.forEach((x,j)=>d[r-1+i][c-1+j]=x);});return this;},setFontWeight(){return this;},setFormula(f){d[r-1]??=[];d[r-1][c-1]=f;return this;}};},appendRow(v){d.push(v);},setFrozenRows(){}};}
const ctx={console,Date,JSON,Math,String,Number,Array,Object,RegExp,Error,URL,
 SpreadsheetApp:{getActive:()=>({getSheetByName:n=>sheets[n]??null,insertSheet:n=>(sheets[n]=Sheet(n)),setSpreadsheetTimeZone(){}}),getUi:()=>({createMenu:()=>({addItem(){return this;},addToUi(){}}),showModalDialog(){}})},
 PropertiesService:{getScriptProperties:()=>({_:{},getProperty(k){return this._[k]??null;},setProperty(k,v){this._[k]=v;}})},
 Utilities:{getUuid:()=>crypto.randomUUID(),DigestAlgorithm:{SHA_256:'sha256'},Charset:{UTF_8:'utf8'},computeDigest:(a,s)=>[...crypto.createHash('sha256').update(s,'utf8').digest()].map(b=>b>127?b-256:b)},
 LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},
 ContentService:{MimeType:{JSON:'json'},createTextOutput:t=>({t,setMimeType(){return this;}})},
 HtmlService:{createHtmlOutput:h=>({h,setTitle(){return this;},addMetaTag(){return this;},setWidth(){return this;},setHeight(){return this;}})},
 ScriptApp:{getService:()=>({getUrl:()=>'https://script.google.com/macros/s/TEST/exec'})}};
vm.createContext(ctx);vm.runInContext(fs.readFileSync(new URL('../PULSE.gs',import.meta.url),'utf8')+';this.__t=PropertiesService;',ctx);
const props=ctx.PropertiesService.getScriptProperties();ctx.PropertiesService.getScriptProperties=()=>props;
vm.runInContext('setup()',ctx);
const token=props.getProperty('PULSE_TOKEN');
const post=(item,tok=token)=>JSON.parse(vm.runInContext('doPost(__e)',Object.assign(ctx,{__e:{postData:{contents:JSON.stringify({token:tok,run:{id:'r1',mode:'core'},item})}}})).t);
export {ctx,sheets,post,token};
