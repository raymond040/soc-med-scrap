// Captured card -> observation record (pure; shared by the Node pipeline and the Google Sheets engine).
import {count} from './core.mjs';
import {parsePublicationLabel,expandCompactAgo,normalizeDateLabel} from './capture-fields.mjs';
// Page <time datetime> values -> explicit-offset ISO, or null.
export function pageTimestamp(v){
 const m=String(v??'').match(/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?)(Z|[+-]\d{2}:?\d{2})$/);
 return m?m[1]+(m[2]==='Z'?'Z':m[2].replace(/^([+-]\d{2}):?(\d{2})$/,'$1:$2')):null;
}

export function makeObservation({source,captureScope,evidenceRef}){
 return ({card,raw,query,url,text})=>{
  const offset=Number.isFinite(raw.publication_browser_offset_minutes)&&Math.abs(raw.publication_browser_offset_minutes)<=840?raw.publication_browser_offset_minutes:null;
  const exact=pageTimestamp(card.published_at),label=String(card.published_label??'').trim();
  const expanded=expandCompactAgo(label),normalized=normalizeDateLabel(expanded,raw.observed_at);
  const pub=exact?{published_at:exact,publication_precision:'exact',publication_basis:'page_datetime_attribute'}:parsePublicationLabel(normalized,raw.observed_at,{offsetMinutes:offset,inferMissingYear:true});
  // Mark dates recovered by normalising the label, so displays use the stored date instead of re-reading the raw label.
  if(!exact&&normalized!==label&&pub.publication_precision!=='display_label_only')pub.publication_basis='visible_label_normalized';
  return {url,text,query,observed_at:raw.observed_at,likes:count(card.likes_label),likes_label:String(card.likes_label??''),comments:null,
   published_label:label,published_at:pub.published_at,publication_precision:pub.publication_precision,publication_basis:pub.publication_basis,
   publication_browser_offset_minutes:offset,capture_scope:captureScope,source,evidence_ref:evidenceRef};
 };
}

