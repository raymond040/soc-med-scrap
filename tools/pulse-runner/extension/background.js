// Opens the runner, and runs it on a schedule. Default: core every 60 minutes (change on the runner page).
const DEFAULTS={schedule_on:true,schedule_mode:'core',schedule_every:60};
async function settings(){return {...DEFAULTS,...((await chrome.storage.local.get('pulse_settings')).pulse_settings??{})};}
async function arm(){const s=await settings();await chrome.alarms.clear('pulse-schedule');
 if(s.schedule_on)chrome.alarms.create('pulse-schedule',{delayInMinutes:1,periodInMinutes:Math.max(15,Number(s.schedule_every)||60)});}
chrome.runtime.onInstalled.addListener(arm);chrome.runtime.onStartup.addListener(arm);
chrome.runtime.onMessage.addListener(m=>{if(m==='pulse-rearm')arm();});
chrome.action.onClicked.addListener(()=>chrome.tabs.create({url:chrome.runtime.getURL('runner.html')}));
chrome.alarms.onAlarm.addListener(async a=>{
 if(a.name!=='pulse-schedule')return;
 const s=await settings();if(!s.schedule_on)return;
 const act=(await chrome.storage.local.get('pulse_active')).pulse_active;
 if(act&&Date.now()-act.at<15*60000)return; // a run is still going: skip this slot
 chrome.tabs.create({url:chrome.runtime.getURL('runner.html?auto=1'),active:false,pinned:true});
});
