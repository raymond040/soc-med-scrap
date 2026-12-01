// Normalised display is separate from raw evidence and exact source timestamps.
const localDay=(at,offset)=>new Date(Date.parse(at)+offset*60000).toISOString().slice(0,10);
const validDay=d=>{const t=Date.parse(d+'T00:00:00Z');return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===d;};
const clockOK=t=>!t||(/^\d{1,2}:\d{2}$/.test(t)&&Number(t.split(':')[0])<24&&Number(t.split(':')[1])<60);
const padClock=t=>t.split(':').map(x=>x.padStart(2,'0')).join(':');
export function parsePublicationLabel(value,observedAt,{offsetMinutes=null,inferMissingYear=false}={}){
 const label=String(value??'').trim();
 const result={published_at:null,published_label:label,publication_precision:label?'display_label_only':'unknown',publication_basis:'visible_card_label',publication_display:null,publication_estimate_day:null,publication_is_estimate:false};
 const zone=offsetMinutes===480?' MYT (UTC+08:00)':'';
 const full=label.match(/^(\d{4}-\d{2}-\d{2})(?:\s+(\d{1,2}:\d{2}))?$/);
 if(full&&validDay(full[1])&&clockOK(full[2]))return {...result,published_at:full[1],publication_precision:full[2]?'minute':'day',publication_basis:'explicit_year_month_day',publication_display:full[1]+(full[2]?' '+padClock(full[2])+zone:' · time not provided')};
 const hasContext=Number.isFinite(offsetMinutes)&&Number.isFinite(Date.parse(observedAt));
 const calendar=label.match(/^(昨天|今天|yesterday|today)(?:\s+(\d{1,2}:\d{2}))?$/i);
 if(calendar&&hasContext&&clockOK(calendar[2])){
  const back=/昨天|yesterday/i.test(calendar[1])?86400000:0;
  const d=localDay(new Date(Date.parse(observedAt)-back).toISOString(),offsetMinutes);
  return {...result,published_at:d,publication_precision:calendar[2]?'calendar_day_with_displayed_clock':'calendar_day',publication_basis:'relative_calendar_label_at_capture_utc_offset_'+offsetMinutes,publication_display:d+(calendar[2]?' '+padClock(calendar[2])+zone:' · time not provided')};
 }
 const elapsed=label.match(/^(\d+)\s*(分钟前|小时前|天前|minutes? ago|hours? ago|days? ago)$/i);
 if(elapsed&&hasContext){
  const n=Number(elapsed[1]),unit=elapsed[2];const factor=/分钟|minute/i.test(unit)?60000:/小时|hour/i.test(unit)?3600000:86400000;
  const t=Date.parse(observedAt)-n*factor;if(!Number.isFinite(t))return result;
  const local=new Date(t+offsetMinutes*60000).toISOString(),d=local.slice(0,10);
  const isDay=factor===86400000;
  return {...result,publication_estimate_day:d,publication_is_estimate:true,publication_precision:isDay?'estimated_day':'estimated_minute',publication_basis:'elapsed_label_subtracted_from_capture_utc_offset_'+offsetMinutes,publication_display:'≈ '+d+(isDay?' · approximate date; time unknown':' '+local.slice(11,16)+zone)+' (calculated from scan time)'};
 }
 const md=label.match(/^(\d{2})-(\d{2})$/);
 if(md){
  if(hasContext&&inferMissingYear){
   const captureDay=localDay(observedAt,offsetMinutes),year=Number(captureDay.slice(0,4));
   // Most recent non-future matching date is an assumption, not source-confirmed year.
   for(let y=year;y>=year-8;y--){const d=y+'-'+md[1]+'-'+md[2];if(validDay(d)&&d<=captureDay)return {...result,publication_estimate_day:d,publication_is_estimate:true,publication_precision:'assumed_year_day',publication_basis:'most_recent_nonfuture_year_assumed_from_capture',publication_display:'≈ '+d+' · year assumed; time not provided'};}
  }
  return {...result,publication_precision:'month_day_year_unknown',publication_display:'Year unknown · '+label+' · time not provided'};
 }
 if(/^刚刚$|^just now$/i.test(label)&&hasContext){const d=localDay(observedAt,offsetMinutes);return {...result,publication_estimate_day:d,publication_is_estimate:true,publication_precision:'estimated_minute',publication_basis:'just_now_at_capture',publication_display:'≈ '+new Date(Date.parse(observedAt)+offsetMinutes*60000).toISOString().slice(0,16).replace('T',' ')+zone};}
 return {...result,publication_display:label?'Unresolved: '+label:'Unknown — not captured'};
}
export function publicationDisplay(record){
 return record.publication_display||record.published_at||record.published_label||'Unknown — not captured';
}

// Shared by browser lanes and displays (moved from browser-lane so both read short labels identically).
// "4d ago" / "1mo ago" / "3h ago" -> "4 days ago" etc. The original label is still stored unchanged.
const UNITS={s:'second',m:'minute',h:'hour',d:'day',w:'week',mo:'month',y:'year'};
export function expandCompactAgo(label){
 // Also bare compact labels used by Threads/X/TikTok: "2h", "3d".
 const m=String(label).match(/^(\d+)\s?(mo|s|m|h|d|w|y)(?: ago)?$/);
 return m?m[1]+' '+UNITS[m[2]]+(m[1]==='1'?'':'s')+' ago':label;
}
// TikTok-style labels: "6-11" (month-day, no year) or "2021-6-14" (unpadded). The year for M-D is the capture year,
// or the previous year if that date would be more than a day in the future. The original label is still stored.
export function normalizeDateLabel(label,observedAt){
 const s=String(label??'').trim();let m=s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
 const ok=(y,mo,d)=>mo>=1&&mo<=12&&d>=1&&d<=31;
 if(m){const [y,mo,d]=[+m[1],+m[2],+m[3]];return ok(y,mo,d)?`${y}-${String(mo).padStart(2,'0')}-${String(d).padStart(2,'0')}`:s;}
 m=s.match(/^(\d{1,2})-(\d{1,2})$/);const t=Date.parse(observedAt);
 if(m&&Number.isFinite(t)){const mo=+m[1],d=+m[2];if(!ok(0,mo,d))return s;const now=new Date(t+8*3600000);let y=now.getUTCFullYear();
  if(Date.UTC(y,mo-1,d)>Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate())+86400000)y--;
  return `${y}-${String(mo).padStart(2,'0')}-${String(d).padStart(2,'0')}`;}
 return s;
}
