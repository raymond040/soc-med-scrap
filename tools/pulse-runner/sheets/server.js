// ===== PULSE Google Sheets server (Apps Script). Receives one search at a time from the PULSE Runner extension. =====
// Repository = one row per post (never duplicated). Scans = one row per search. One tab per platform (live FILTER views).
// Columns Status / Owner / Notes are for the team and are never overwritten by the script.
var REPO='Repository',SCANS='Scans',PLATFORM_TABS=['Threads','X','TikTok','YouTube'];
var COLS=['Platform','Post ID','Link','First seen','Last seen','Times seen','Priority','Topic','Market','Handling','Handling reason','Published','Likes','First search','Anchor','Text','Changed at','Status','Owner','Notes'];
var ENGINE_COLS=17; // A..Q written by the script; R..T belong to the team
var SCAN_COLS=['Time','Run','Mode','Platform','Search','Status','Captured','Kept','Dropped (no MY anchor)','New posts','Repeats','Reason'];
var PRIO={P0:0,P1:1,P2:2,P3:3};

function onOpen(){
 SpreadsheetApp.getUi().createMenu('PULSE').addItem('Set up / connection details','setup').addItem('Open dashboard','openDashboard').addToUi();
}
function sheet_(name,cols){
 var ss=SpreadsheetApp.getActive(),sh=ss.getSheetByName(name);
 if(!sh){sh=ss.insertSheet(name);}
 if(cols&&sh.getLastRow()===0){sh.getRange(1,1,1,cols.length).setValues([cols]).setFontWeight('bold');sh.setFrozenRows(1);}
 return sh;
}
function token_(){
 var p=PropertiesService.getScriptProperties(),t=p.getProperty('PULSE_TOKEN');
 if(!t){t=Utilities.getUuid().replace(/-/g,'');p.setProperty('PULSE_TOKEN',t);}
 return t;
}
function setup(){
 var ss=SpreadsheetApp.getActive();ss.setSpreadsheetTimeZone('Asia/Kuala_Lumpur');
 sheet_(REPO,COLS);sheet_(SCANS,SCAN_COLS);
 PLATFORM_TABS.forEach(function(p){
  var sh=sheet_(p);
  if(sh.getLastRow()===0){
   sh.getRange(1,1,1,COLS.length).setValues([COLS]).setFontWeight('bold');sh.setFrozenRows(1);
   sh.getRange(2,1).setFormula('=IFERROR(SORT(FILTER('+REPO+'!A2:T,'+REPO+'!A2:A="'+p+'"),7,TRUE,5,FALSE),"No '+p+' posts yet")');
  }
 });
 var url=ScriptApp.getService().getUrl();
 var html='<div style="font-family:Arial;font-size:13px;line-height:1.5">'+
  (url?'<b>Web app URL</b><br><input style="width:100%" value="'+url+'" readonly onclick="this.select()"><br><br>':'<b>Not deployed yet.</b> Deploy → New deployment → type Web app → Execute as: Me → Who has access: Anyone (or anyone in your company) → Deploy. Then run this menu again.<br><br>')+
  '<b>Token</b><br><input style="width:100%" value="'+token_()+'" readonly onclick="this.select()"><br><br>Paste both into the PULSE Runner page (Google Sheet section) and click Save.</div>';
 SpreadsheetApp.getUi().showModalDialog(HtmlService.createHtmlOutput(html).setWidth(520).setHeight(260),'PULSE connection');
}
function openDashboard(){
 var url=ScriptApp.getService().getUrl();
 SpreadsheetApp.getUi().showModalDialog(HtmlService.createHtmlOutput(url?'<a href="'+url+'" target="_blank">Open the PULSE dashboard</a>':'Deploy the web app first (PULSE → Set up).').setWidth(320).setHeight(80),'Dashboard');
}
function json_(o){return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);}
function norm_(s){return String(s||'').replace(/\s+/g,' ').trim();}

function doPost(e){
 var body;try{body=JSON.parse(e.postData.contents);}catch(err){return json_({ok:false,error:'bad json'});}
 if(!body||body.token!==token_())return json_({ok:false,error:'bad token'});
 var lock=LockService.getScriptLock();lock.waitLock(30000);
 try{return json_(ingestItem_(body.item,body.run||{}));}
 catch(err){return json_({ok:false,error:String(err&&err.message||err)});}
 finally{lock.releaseLock();}
}
function ingestItem_(item,run){
 var res=PulseEngine.processItem(item),repo=sheet_(REPO,COLS),scans=sheet_(SCANS,SCAN_COLS);
 var last=repo.getLastRow(),index={};
 if(last>1){var ids=repo.getRange(2,2,last-1,1).getValues();for(var i=0;i<ids.length;i++)index[ids[i][0]]=i+2;}
 var now=new Date(),obs=new Date(item.observed_at||now),adds=[],nNew=0,nRep=0;
 res.rows.forEach(function(r){
  var at=index[r.id];
  var fresh=[r.platform,r.id,r.url,obs,obs,1,r.priority,r.topic,r.market,r.handling,r.handling_reason,r.published,r.likes,r.query,r.anchor,r.text,''];
  if(!at){adds.push(fresh.concat(['','','']));index[r.id]=-1;nNew++;return;}
  if(at===-1){nRep++;return;}
  var rg=repo.getRange(at,1,1,ENGINE_COLS),v=rg.getValues()[0];
  v[4]=obs>v[4]?obs:v[4];v[5]=(Number(v[5])||0)+1;if(r.likes!=='')v[12]=r.likes;
  if(norm_(r.text)&&norm_(r.text)!==norm_(v[15])){v[15]=r.text;v[6]=r.priority;v[7]=r.topic;v[8]=r.market;v[9]=r.handling;v[10]=r.handling_reason;v[11]=r.published;v[16]=now;}
  rg.setValues([v]);nRep++;
 });
 if(adds.length)repo.getRange(repo.getLastRow()+1,1,adds.length,COLS.length).setValues(adds);
 scans.appendRow([now,run.id||'',run.mode||'',PulseEngine.LABEL[item.platform]||item.platform,item.query,item.status,res.captured,res.kept,res.dropped_no_anchor,nNew,nRep,[String(item.reason||''),res.no_text?res.no_text+' without text (image/video only)':'',res.unreadable?res.unreadable+' unreadable: '+res.first_error:''].filter(Boolean).join(' | ').slice(0,300)]);
 return {ok:true,kept:res.kept,new_posts:nNew,repeats:nRep,dropped_no_anchor:res.dropped_no_anchor};
}

function doGet(){
 return HtmlService.createHtmlOutput(DASHBOARD_HTML).setTitle('PULSE dashboard').addMetaTag('viewport','width=device-width, initial-scale=1');
}
function getDashboardData(){
 var repo=sheet_(REPO,COLS),last=repo.getLastRow(),rows=[];
 if(last>1){
  var v=repo.getRange(2,1,last-1,COLS.length).getValues();
  // google.script.run cannot send Date objects: every field leaves as text or number.
  var iso=function(x){var d=x instanceof Date?x:(x?new Date(x):null);return d&&!isNaN(d)?d.toISOString():'';};
  var txt=function(x){return x instanceof Date?iso(x):(x==null?'':String(x));};
  rows=v.map(function(r){return {platform:txt(r[0]),id:txt(r[1]),url:txt(r[2]),first_seen:iso(r[3]),last_seen:iso(r[4]),times_seen:Number(r[5])||0,priority:txt(r[6]),topic:txt(r[7]),market:txt(r[8]),handling:txt(r[9]),handling_reason:txt(r[10]),published:txt(r[11]),likes:txt(r[12]),query:txt(r[13]),anchor:txt(r[14]),text:txt(r[15]).slice(0,600),changed_at:iso(r[16]),status:txt(r[17]),owner:txt(r[18]),notes:txt(r[19])};});
  rows.sort(function(a,b){return (PRIO[a.priority]===undefined?9:PRIO[a.priority])-(PRIO[b.priority]===undefined?9:PRIO[b.priority])||(b.last_seen>a.last_seen?1:-1);});
 }
 var scans=sheet_(SCANS,SCAN_COLS),sl=scans.getLastRow(),recent=[];
 if(sl>1){var n=Math.min(400,sl-1);recent=scans.getRange(sl-n+1,1,n,SCAN_COLS.length).getValues().map(function(r){var t=function(x){return x instanceof Date?x.toISOString():(x==null?'':String(x));};return {time:t(r[0]),run:t(r[1]),mode:t(r[2]),platform:t(r[3]),search:t(r[4]),status:t(r[5]),captured:t(r[6]),kept:t(r[7]),dropped:t(r[8]),new_posts:t(r[9]),repeats:t(r[10]),reason:t(r[11])};});}
 return {rows:rows.slice(0,8000),total:rows.length,scans:recent,generated_at:new Date().toISOString(),version:PulseEngine.VERSION};
}
