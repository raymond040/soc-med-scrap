import {hash,timestamp} from './core.mjs';
import {parsePublicationLabel} from './capture-fields.mjs';
export function englishText(post){
 if(post.latest.translation)return post.latest.translation;
 const t=post.translation_en;
 return t&&t.source_text_hash===hash(post.latest.text)?t.text:'';
}
export function publicationView(record){
 // Exact machine-readable timestamps (official API, or a page's <time datetime> attribute, e.g. Threads) are shown as exact MYT times.
 // Browser-captured labels (XHS) never carry this basis and keep the original parsing below.
 if(record.publication_basis==='platform_api_timestamp'||record.publication_basis==='page_datetime_attribute'){
  const t=timestamp(record.published_at);
  if(t){const myt=new Date(Date.parse(t)+8*3600000).toISOString();return {published_at:t,published_label:record.published_label||'',publication_precision:'exact',publication_basis:record.publication_basis,publication_display:myt.slice(0,10)+' '+myt.slice(11,16)+' MYT',publication_estimate_day:myt.slice(0,10),publication_is_estimate:false};}
 }
 return parsePublicationLabel(record.published_label||record.published_at||'',record.publication_observed_at??record.observed_at,{offsetMinutes:Number.isFinite(record.publication_browser_offset_minutes)?record.publication_browser_offset_minutes:null,inferMissingYear:true});
}
export function compactPublication(record){
 const view=publicationView(record),text=view.publication_display||'';
 const match=text.match(/^(≈ )?\d{4}-\d{2}-\d{2}(?: \d{2}:\d{2}(?: MYT)?)?/);
 return {text:match?match[0]:(!record.published_label&&!record.published_at?'Not captured':text),tooltip:[record.published_label||record.published_at||'No source date',view.publication_basis,view.publication_precision].join(' · ')};
}
