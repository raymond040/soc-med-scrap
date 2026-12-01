// Engine bundled into the Google Sheets script. Same functions as the Node pipeline: canonical IDs,
// observation/publication parsing, must-match filter, rule triage and handling. No storage here.
import {normalizeRecord,analyze} from '../../../packages/core/src/core.mjs';
import {makeObservation} from '../../../packages/core/src/observation.mjs';
import {handlingRecommendation,handlingLabels} from '../../../packages/core/src/handling.mjs';
import {compactPublication} from '../../../packages/core/src/presentation.mjs';
import {sourceLinks} from '../../../packages/core/src/source-links.mjs';
import {PLATFORMS} from '../../../packages/core/src/platforms.mjs';
import policy from '../../../packages/core/config/policy.json';
import queries from '../queries.json';

export const VERSION=queries.version;
const MUST=new RegExp(queries.must_match.pattern,queries.must_match.flags);
const LABEL={threads:'Threads',x:'X',tiktok:'TikTok',youtube:'YouTube',xhs:'XHS'};
export {LABEL};

// item: one search result from the extension. Returns {rows, captured, kept, dropped_no_anchor, unreadable}.
export function processItem(item){
 const P=PLATFORMS[item.platform];if(!P)throw Error('Unknown platform '+item.platform);
 const observe=makeObservation({source:item.platform+'_browser_first_batch',captureScope:'first_batch_visible_result_text',evidenceRef:'PULSE Runner extension; visible search-result text only'});
 const raw={observed_at:item.observed_at,publication_browser_offset_minutes:item.publication_browser_offset_minutes};
 const rows=[];let dropped=0,unreadable=0,noText=0,firstError='';const seen=new Set();
 for(const card of item.cards??[]){
  const text=String(card.text??'').trim();
  let url;try{url=new URL(String(card.href??''),P.defaultBase).href;}catch(e){unreadable++;firstError=firstError||('bad link: '+String(e.message||e).slice(0,80));continue;}
  if(!text){noText++;continue;}
  if(!MUST.test(text)){dropped++;continue;}
  let rec;try{rec=normalizeRecord(observe({card,raw,query:item.query,url,text}),item.observed_at);}catch(e){unreadable++;firstError=firstError||String(e.message||e).slice(0,80);continue;}
  if(seen.has(rec.id))continue;seen.add(rec.id);
  const a=analyze(rec,policy),h=handlingRecommendation({latest:rec,analysis:a});
  rows.push({platform:LABEL[item.platform],id:rec.id,url:sourceLinks(rec).direct??rec.url,observed_at:rec.observed_at,
   priority:a.priority,topic:a.operational_topic,market:a.market,handling:handlingLabels[h.decision],handling_reason:h.reason,
   published:compactPublication(rec).text,likes:rec.likes??'',query:item.query,anchor:item.anchor??'',text:rec.text});
 }
 return {rows,captured:(item.cards??[]).length,kept:rows.length,dropped_no_anchor:dropped,no_text:noText,unreadable,first_error:firstError};
}
