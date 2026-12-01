// PULSE Runner — deterministic capture loop. No AI, no clicks, no scrolling, no stealth.
// One search at a time in a visible window; fixed gap per platform; stops a platform on any block signal.
const C=self.PULSE_CONFIG,KEY='pulse_capture';
const $=id=>document.getElementById(id);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let stopRequested=false;
const AUTO=new URLSearchParams(location.search).get('auto')==='1';
const DEFAULTS={schedule_on:true,schedule_mode:'core',schedule_every:60,autodl:false,sheet_url:'',sheet_token:''};
let S={...DEFAULTS};
const BLOCK_TEXT=/(log ?in|sign ?in|sign ?up) to (continue|see|view)|something went wrong|try again later|rate limit|too many requests|captcha|verify (that )?you('| a)re (a )?human|unusual traffic|suspicious activity|account (is )?(locked|suspended)/i;
const BLOCK_URL=/\/login|\/i\/flow|onboarding|accounts\.google\.com|consent\.youtube|\/challenge|\/captcha/i;
const NO_RESULTS=/no results|couldn.t find|no matching|tiada hasil|try searching for something else|did not match any/i;

function log(msg,cls){const d=document.createElement('div');d.textContent=new Date().toLocaleTimeString()+'  '+msg;if(cls)d.className=cls;$('log').appendChild(d);$('log').scrollTop=1e9;}
async function loadSettings(){S={...DEFAULTS,...((await chrome.storage.local.get('pulse_settings')).pulse_settings??{})};return S;}
async function saveSettings(patch){S={...S,...patch};await chrome.storage.local.set({pulse_settings:S});chrome.runtime.sendMessage('pulse-rearm').catch(()=>{});}
const sheetOn=()=>/^https:\/\/script\.google(usercontent)?\.com\//.test(S.sheet_url)&&!!S.sheet_token;
// Direct call works when the web app allows "Anyone". Company-only web apps (URL has /a/<domain>/) need your Google
// sign-in, which background requests can't carry, so those calls go through a pinned tab of the web app itself.
let relayId=null;
function parseReply(t){let j;try{j=JSON.parse(t);}catch{throw Error(/<html/i.test(t)?'got a web page instead of a reply (open the web app URL in Chrome and sign in)':'unexpected reply');}if(!j.ok)throw Error(j.error||'sheet error');return j;}
async function relayTab(){
 if(relayId){try{const t=await chrome.tabs.get(relayId);if(t)return relayId;}catch{}}
 const t=await chrome.tabs.create({url:S.sheet_url,active:false,pinned:true});relayId=t.id;
 await waitComplete(relayId,45000);await sleep(1500);return relayId;
}
async function closeRelay(){if(relayId){try{await chrome.tabs.remove(relayId);}catch{}relayId=null;}}
async function postViaRelay(body){
 const id=await relayTab(),tab=await chrome.tabs.get(id);
 if(!/^https:\/\/script\.google\.com\//.test(tab.url||''))throw Error('the web app tab is not on script.google.com (sign in to Google in this Chrome, then retry)');
 const [{result:r}]=await chrome.scripting.executeScript({target:{tabId:id},func:async(url,b)=>{try{const x=await fetch(url,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:b,redirect:'follow'});return {ok:true,text:await x.text()};}catch(e){return {ok:false,error:String(e&&e.message||e)};}},args:[S.sheet_url,body]});
 if(!r.ok)throw Error(r.error);return parseReply(r.text);
}
async function postOne(entry){
 const body=JSON.stringify({token:S.sheet_token,...entry});
 if(!/\/a\/[^/]+\/macros\//.test(S.sheet_url)){
  try{const r=await fetch(S.sheet_url,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body,redirect:'follow',credentials:'omit'});return parseReply(await r.text());}
  catch(e){if(!/fetch|network|web page/i.test(String(e.message)))throw e;}
 }
 try{return await postViaRelay(body);}
 catch(e){ // last resort: direct call carrying your Google cookies (works if Chrome allows them for extensions)
  try{const r=await fetch(S.sheet_url,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body,redirect:'follow',credentials:'include'});return parseReply(await r.text());}
  catch(e2){throw Error('via web-app tab: '+e.message+' | direct: '+e2.message);}
 }
}
async function outbox(){return (await chrome.storage.local.get('pulse_outbox')).pulse_outbox??[];}
// Sends queued results first (oldest first), then this one. Anything that fails stays queued for the next attempt.
async function deliver(item,cap){
 if(!sheetOn())return;
 const q=await outbox();if(item)q.push({item,run:{id:cap.started_at,mode:cap.mode}});
 let sent=0,last=null;
 while(q.length){try{last=await postOne(q[0]);q.shift();sent++;}catch(e){await chrome.storage.local.set({pulse_outbox:q});log('Sheet not reached ('+e.message+'). '+q.length+' result(s) queued; will retry.','warn');return;}}
 await chrome.storage.local.set({pulse_outbox:q});
 if(item&&last)log('  → sheet: '+last.new_posts+' new, '+last.repeats+' repeat(s)'+(last.dropped_no_anchor?', '+last.dropped_no_anchor+' without MY anchor':'')+(sent>1?' (+'+(sent-1)+' queued sent)':''));
}
async function load(){return (await chrome.storage.local.get(KEY))[KEY]??{schema:'pulse-capture-1',config_version:C.version,started_at:null,items:[]};}
async function save(cap){await chrome.storage.local.set({[KEY]:cap});}
const modeNow=()=>(document.querySelector('input[name=mode]:checked')||{}).value||'sweep';
const listFor=(p,m)=>C.platforms[p].modes[m];
const urlFor=(p,q)=>C.platforms[p].search_url_template.replace('{q}',encodeURIComponent(q.q));

function renderPlatforms(){
 const m=modeNow();$('plats').innerHTML='';
 for(const [k,p] of Object.entries(C.platforms)){
  const n=listFor(k,m).length,min=Math.round(n*p.gap_ms/60000);
  const l=document.createElement('label');l.style.cssText='display:block;margin:4px 0';
  l.innerHTML=n?`<input type="checkbox" value="${k}" checked> ${p.label} <span class="mute">— ${n} searches, ${Math.round(p.gap_ms/1000)} s apart, about ${min} min</span>`:`<input type="checkbox" value="${k}" disabled> ${p.label} <span class="mute">— not part of this run size</span>`;
  $('plats').appendChild(l);
 }
 $('modenote').textContent=C.mode_notes[m]+' Platforms run side by side in separate windows, so total time ≈ the slowest platform.';
}
function renderModes(){
 $('modes').innerHTML=['hourly','core','sweep','exhaustive'].map(m=>`<label style="margin-right:16px"><input type="radio" name="mode" value="${m}" ${m==='hourly'?'checked':''}> ${m}</label>`).join('');
 for(const r of document.querySelectorAll('input[name=mode]'))r.onchange=renderPlatforms;
}
function waitComplete(tabId,timeout){
 return new Promise(res=>{let done=false;const t=setTimeout(()=>{if(!done){done=true;chrome.tabs.onUpdated.removeListener(f);res(false);}},timeout);
  const f=(id,info)=>{if(id===tabId&&info.status==='complete'&&!done){done=true;clearTimeout(t);chrome.tabs.onUpdated.removeListener(f);res(true);}};
  chrome.tabs.onUpdated.addListener(f);});
}
async function captureOne(tabId,p,q){
 const P=C.platforms[p],url=urlFor(p,q),navStart=Date.now();
 await chrome.tabs.update(tabId,{url});
 const loaded=await waitComplete(tabId,C.load_timeout_ms);
 await sleep(C.settle_ms);
 const tab=await chrome.tabs.get(tabId);
 const item={platform:p,query:q.label,url,observed_at:new Date().toISOString(),publication_browser_offset_minutes:-new Date().getTimezoneOffset(),cards:[],status:'failed',reason:''};
 if(BLOCK_URL.test(tab.url||'')){item.status='blocked';item.reason='Redirected to a sign-in/consent/challenge page';return {item,navStart,blocked:true};}
 try{
  const [{result:r}]=await chrome.scripting.executeScript({target:{tabId},func:P.extractor==='threads'?self.threadsExtract:self.cardExtract,args:P.extractor==='threads'?[C.max_posts]:[P.card,C.max_posts]});
  const [{result:page}]=await chrome.scripting.executeScript({target:{tabId},func:()=>(document.body&&document.body.innerText||'').slice(0,2000)});
  item.observed_at=r.observed_at;item.publication_browser_offset_minutes=r.publication_browser_offset_minutes;item.container_mode=r.container_mode??null;
  item.cards=r.cards.map(c=>({...c,text:String(c.text||'').slice(0,400)}));
  if(item.cards.length){item.status='complete';item.reason=loaded?'':'Page load event timed out; captured what was rendered.';}
  else if(BLOCK_TEXT.test(page)){item.status='blocked';item.reason='Block/error text on page: '+(page.match(BLOCK_TEXT)||[''])[0];return {item,navStart,blocked:true};}
  else if(NO_RESULTS.test(page)){item.status='complete';item.zero_results_confirmed=true;item.reason='Page explicitly showed no results';}
  else{item.status='failed';item.reason='No results rendered and no explicit no-results message (loading or layout change)';}
 }catch(e){item.status='failed';item.reason='Extractor could not run: '+String(e.message||e).slice(0,160);}
 return {item,navStart,blocked:false};
}
async function runPlatform(p,mode,cap,progress,slot){
 const P=C.platforms[p],have=new Set(cap.items.filter(i=>i.platform===p).map(i=>i.query));
 const queue=listFor(p,mode).filter(q=>!have.has(q.label));
 if(!queue.length){log(P.label+': nothing left for this mode.');return;}
 // Tile windows 2×2 so none is hidden behind another (Chrome pauses rendering in fully covered windows).
 const W=Math.floor(screen.availWidth/2),H=Math.floor(screen.availHeight/2);
 const win=await chrome.windows.create({url:'about:blank',focused:false,state:'normal',width:Math.max(W,500),height:Math.max(H,450),left:(screen.availLeft||0)+(slot%2)*W,top:(screen.availTop||0)+Math.floor(slot/2)*H});const tabId=win.tabs[0].id;
 log(P.label+': '+queue.length+' searches in its own window.');
 let blocked=false;
 for(const q of queue){
  if(stopRequested)break;
  if(blocked){cap.items.push({platform:p,query:q.label,anchor:q.anchor,category:q.category,url:urlFor(p,q),observed_at:new Date().toISOString(),publication_browser_offset_minutes:-new Date().getTimezoneOffset(),cards:[],status:'blocked',reason:'Not attempted: '+P.label+' was blocked earlier in this run'});await save(cap);progress();continue;}
  const {item,navStart,blocked:b}=await captureOne(tabId,p,q);
  Object.assign(item,{anchor:q.anchor,category:q.category});
  cap.items.push(item);cap.finished_at=new Date().toISOString();await save(cap);progress();
  await chrome.storage.local.set({pulse_active:{at:Date.now(),mode}});
  await deliver(item,cap);
  log(P.label+' | '+q.label+' -> '+item.status+' ('+item.cards.length+')'+(item.reason?' — '+item.reason:''),item.status==='complete'?'':'warn');
  if(b){blocked=true;log(P.label+' stopped for this run. Check the account in a normal tab before the next run. No retry.','warn');}
  const wait=P.gap_ms-(Date.now()-navStart);if(wait>0&&!stopRequested)await sleep(wait);
 }
 try{await chrome.windows.remove(win.id);}catch{}
 log(P.label+': done.');
}
async function run(){
 stopRequested=false;$('start').disabled=true;$('stop').disabled=false;
 const mode=modeNow(),chosen=[...document.querySelectorAll('#plats input:checked')].map(i=>i.value);
 const cap=await load();
 if(cap.items.length&&cap.mode&&cap.mode!==mode){log('Saved results are from a '+cap.mode+' run. Download and Clear them first, or switch back to '+cap.mode+'.','warn');$('start').disabled=false;$('stop').disabled=true;return;}
 cap.started_at??=new Date().toISOString();cap.config_version=C.version;cap.mode=mode;
 const total=chosen.reduce((n,p)=>n+listFor(p,mode).length,0);
 const progress=()=>{const done=cap.items.filter(i=>chosen.includes(i.platform)).length;$('prog').style.width=Math.min(100,Math.round(100*done/total))+'%';$('status').textContent=done+' of '+total+' searches done';};
 progress();log('Started '+mode+' run: '+chosen.join(', ')+'. Keep the work windows open and uncovered; do not minimise them.');
 await Promise.all(chosen.map((p,i)=>runPlatform(p,mode,cap,progress,i).catch(e=>log(C.platforms[p].label+' error: '+e.message,'warn'))));
 $('status').textContent=stopRequested?'Stopped. Start resumes; Download saves what you have.':'Finished.';
 log(stopRequested?'Stopped by you.':'All platforms finished.');$('start').disabled=false;$('stop').disabled=true;
 await chrome.storage.local.remove('pulse_active');
 if(stopRequested)return;
 await finishDelivery();
}
// After a full run: make sure everything reached the sheet (and/or a file), then clear the browser copy.
async function finishDelivery(){
 if(sheetOn()){await deliver(null);const left=(await outbox()).length;
  if(left){log(left+' result(s) still queued for the sheet; kept here and retried on the next run.','warn');return false;}
  log('All results are in the Google Sheet.');await closeRelay();}
 if(S.autodl){const ok=await autoSave();if(!ok)return false;}
 else if(sheetOn()){await chrome.storage.local.remove(KEY);}
 else{log('No Google Sheet set and file saving is off: results stay in this browser. Use "Download capture file" or set up the sheet.','warn');return false;}
 return true;
}
// Saves the capture silently into Downloads/pulse-captures/ and clears it from the browser only after Chrome confirms the file is complete.
async function autoSave(){
 const cap=await load();if(!cap.items.length)return true;
 if(!chrome.downloads?.download||!chrome.downloads?.onChanged){log('File saving is unavailable (Chrome did not grant the downloads permission). Untick "Also save each run as a file"; results are kept here and go to the Google Sheet.','warn');return false;}
 const url=URL.createObjectURL(new Blob([JSON.stringify(cap)],{type:'application/json'}));
 const name='pulse-captures/pulse-capture-'+String(cap.started_at).replace(/[:.]/g,'-')+'.json';
 try{
  const id=await chrome.downloads.download({url,filename:name,saveAs:false,conflictAction:'uniquify'});
  const ok=await new Promise(res=>{const t=setTimeout(()=>{chrome.downloads.onChanged.removeListener(f);res(false);},120000);
   const f=d=>{if(d.id===id&&d.state){if(d.state.current==='complete'){clearTimeout(t);chrome.downloads.onChanged.removeListener(f);res(true);}else if(d.state.current==='interrupted'){clearTimeout(t);chrome.downloads.onChanged.removeListener(f);res(false);}}};
   chrome.downloads.onChanged.addListener(f);});
  if(!ok){log('Automatic save did not complete. Results are kept here; use "Download capture file".','warn');return false;}
  await chrome.storage.local.remove(KEY);log('Saved '+name+' ('+cap.items.length+' searches) and cleared it from the browser.');return true;
 }catch(e){log('Automatic save failed: '+e.message+'. Results are kept here; use "Download capture file".','warn');return false;}
 finally{setTimeout(()=>URL.revokeObjectURL(url),5000);}
}
async function download(){
 const cap=await load();if(!cap.items.length){log('Nothing captured yet.');return;}
 const blob=new Blob([JSON.stringify(cap,null,1)],{type:'application/json'});
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='pulse-capture-'+(cap.started_at||new Date().toISOString()).replace(/[:.]/g,'-')+'.json';a.click();
 log('Downloaded '+cap.items.length+' searches. Next: node tools/pulse-runner/ingest.mjs <that file>');
}
$('start').onclick=()=>run().catch(e=>{log('Error: '+e.message,'warn');$('start').disabled=false;$('stop').disabled=true;});
$('stop').onclick=()=>{stopRequested=true;$('stop').disabled=true;};
$('dl').onclick=download;
$('clear').onclick=async()=>{if(confirm('Delete the saved results in this browser? Download them first if you need them.')){await chrome.storage.local.remove(KEY);log('Cleared.');}};
function bindSettings(){
 $('sheet_url').value=S.sheet_url;$('sheet_token').value=S.sheet_token;$('schedule_on').checked=S.schedule_on;$('schedule_every').value=S.schedule_every;$('schedule_mode').value=S.schedule_mode;$('autodl').checked=S.autodl;
 $('save_sheet').onclick=async()=>{await saveSettings({sheet_url:$('sheet_url').value.trim(),sheet_token:$('sheet_token').value.trim()});log(sheetOn()?'Sheet settings saved.':'Sheet settings saved, but the URL must start with https://script.google.com/ and a token is needed.',sheetOn()?'':'warn');};
 $('test_sheet').onclick=async()=>{await saveSettings({sheet_url:$('sheet_url').value.trim(),sheet_token:$('sheet_token').value.trim()});if(!sheetOn()){log('Enter the web app URL and token first.','warn');return;}
  try{await postOne({run:{id:'connection-test',mode:'test'},item:{platform:'threads',query:'connection test',observed_at:new Date().toISOString(),publication_browser_offset_minutes:-new Date().getTimezoneOffset(),cards:[],status:'complete',reason:'Connection test from PULSE Runner'}});log('Sheet connection OK (a "connection test" row was added to the Scans tab).');}catch(e){log('Sheet test failed: '+e.message,'warn');}finally{await closeRelay();}};
 for(const id of ['schedule_on','schedule_every','schedule_mode','autodl'])$(id).addEventListener('change',()=>saveSettings({schedule_on:$('schedule_on').checked,schedule_every:Math.max(15,Number($('schedule_every').value)||60),schedule_mode:$('schedule_mode').value,autodl:$('autodl').checked}).then(showNext));
}
async function showNext(){const a=await chrome.alarms.get('pulse-schedule');$('next').textContent=S.schedule_on&&a?'Next scheduled run: '+new Date(a.scheduledTime).toLocaleTimeString()+' ('+S.schedule_mode+', every '+S.schedule_every+' min).':'Schedule is off.';}
async function autoRun(){
 const cap=await load(),q=await outbox();
 if(cap.items.length&&!cap.finished_ok){
  // A previous run was interrupted. If it is fully delivered to the sheet, start fresh; otherwise keep it and try delivery first.
  if(sheetOn()&&!q.length)await chrome.storage.local.remove(KEY);
  else if(sheetOn()){await deliver(null);if((await outbox()).length){log('Previous results still not delivered to the sheet; this scheduled run is skipped.','warn');return;}await chrome.storage.local.remove(KEY);}
  else{log('Previous results not delivered (no sheet set). Scheduled run skipped.','warn');return;}
 }
 const r=document.querySelector('input[name=mode][value="'+S.schedule_mode+'"]');if(r){r.checked=true;renderPlatforms();}
 log('Scheduled '+S.schedule_mode+' run starting.');
 await run();
 setTimeout(async()=>{const t=await chrome.tabs.getCurrent();if(t)chrome.tabs.remove(t.id);},5000);
}
(async()=>{
 await loadSettings();renderModes();renderPlatforms();bindSettings();showNext();
 const c=await load();
 if(AUTO){autoRun().catch(e=>log('Scheduled run error: '+e.message,'warn'));return;}
 if(c.items.length)log(c.items.length+' searches already saved from an earlier session. Start resumes; Download saves them.');
 if(!sheetOn())log('Set up the Google Sheet below so every search goes straight into the master repository.','warn');
})();
