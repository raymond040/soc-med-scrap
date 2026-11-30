// PULSE Runner — deterministic capture loop. No AI, no clicks, no scrolling, no stealth.
// One search at a time in a visible window; fixed gap per platform; stops a platform on any block signal.
const C=self.PULSE_CONFIG,KEY='pulse_capture';
const $=id=>document.getElementById(id);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let stopRequested=false;
const BLOCK_TEXT=/(log ?in|sign ?in|sign ?up) to (continue|see|view)|something went wrong|try again later|rate limit|too many requests|captcha|verify (that )?you('| a)re (a )?human|unusual traffic|suspicious activity|account (is )?(locked|suspended)/i;
const BLOCK_URL=/\/login|\/i\/flow|onboarding|accounts\.google\.com|consent\.youtube|\/challenge|\/captcha/i;
const NO_RESULTS=/no results|couldn.t find|no matching|tiada hasil|try searching for something else|did not match any/i;

function log(msg,cls){const d=document.createElement('div');d.textContent=new Date().toLocaleTimeString()+'  '+msg;if(cls)d.className=cls;$('log').appendChild(d);$('log').scrollTop=1e9;}
async function load(){return (await chrome.storage.local.get(KEY))[KEY]??{schema:'pulse-capture-1',config_version:C.version,started_at:null,items:[]};}
async function save(cap){await chrome.storage.local.set({[KEY]:cap});}
const urlFor=(p,q)=>C.platforms[p].search_url_template.replace('{q}',encodeURIComponent(q.q));

function renderPlatforms(){
 $('plats').innerHTML='';
 for(const [k,p] of Object.entries(C.platforms)){
  const l=document.createElement('label');l.style.marginRight='16px';
  l.innerHTML=`<input type="checkbox" value="${k}" checked> ${p.label} <span class="mute">(${C.queries.length} searches, ${Math.round(p.gap_ms/1000)} s apart)</span>`;
  $('plats').appendChild(l);
 }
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
async function run(){
 stopRequested=false;$('start').disabled=true;$('stop').disabled=false;
 const chosen=[...document.querySelectorAll('#plats input:checked')].map(i=>i.value);
 const cap=await load();cap.started_at??=new Date().toISOString();cap.config_version=C.version;
 const have=new Set(cap.items.map(i=>i.platform+'|'+i.query));
 const queue=chosen.flatMap(p=>C.queries.map(q=>({p,q}))).filter(x=>!have.has(x.p+'|'+x.q.label));
 const total=chosen.length*C.queries.length;let done=total-queue.length;
 if(!queue.length){log('Nothing left to capture for the selected platforms. Download the file, or Clear to start over.');$('start').disabled=false;$('stop').disabled=true;return;}
 const win=await chrome.windows.create({url:'about:blank',focused:true,width:1280,height:900});const tabId=win.tabs[0].id;
 const blockedPlatforms=new Set();
 log('Started: '+queue.length+' searches across '+chosen.join(', ')+'. Keep the work window open.');
 for(const {p,q} of queue){
  if(stopRequested){log('Stopped by you. Progress is saved; Start resumes where it left off.','warn');break;}
  if(blockedPlatforms.has(p)){cap.items.push({platform:p,query:q.label,url:urlFor(p,q),observed_at:new Date().toISOString(),publication_browser_offset_minutes:-new Date().getTimezoneOffset(),cards:[],status:'blocked',reason:'Not attempted: '+C.platforms[p].label+' was blocked earlier in this run'});await save(cap);done++;continue;}
  $('status').textContent=C.platforms[p].label+' — '+q.label;
  const {item,navStart,blocked}=await captureOne(tabId,p,q);
  cap.items.push(item);cap.finished_at=new Date().toISOString();await save(cap);done++;
  $('prog').style.width=Math.round(100*done/total)+'%';
  log(C.platforms[p].label+' | '+q.label+' -> '+item.status+' ('+item.cards.length+' posts)'+(item.reason?' — '+item.reason:''),item.status==='complete'?'':'warn');
  if(blocked){blockedPlatforms.add(p);log(C.platforms[p].label+' stopped for this run. Check the account in a normal tab before the next run. No retry.','warn');}
  const wait=C.platforms[p].gap_ms-(Date.now()-navStart);if(wait>0&&!stopRequested)await sleep(wait);
 }
 try{await chrome.windows.remove(win.id);}catch{}
 $('status').textContent='Finished. '+cap.items.length+' searches saved. Click "Download capture file".';
 log('Finished. Click "Download capture file".');$('start').disabled=false;$('stop').disabled=true;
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
renderPlatforms();
load().then(c=>{if(c.items.length)log(c.items.length+' searches already saved from an earlier session. Start resumes; Download saves them.');});
