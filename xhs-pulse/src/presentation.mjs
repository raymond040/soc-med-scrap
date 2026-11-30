import {hash} from './core.mjs';
import {parsePublicationLabel} from './capture-fields.mjs';
export function englishText(post){
 if(post.latest.translation)return post.latest.translation;
 const t=post.translation_en;
 return t&&t.source_text_hash===hash(post.latest.text)?t.text:'';
}
export function publicationView(record){
 return parsePublicationLabel(record.published_label||record.published_at||'',record.publication_observed_at??record.observed_at,{offsetMinutes:Number.isFinite(record.publication_browser_offset_minutes)?record.publication_browser_offset_minutes:null,inferMissingYear:true});
}
export function compactPublication(record){
 const view=publicationView(record),text=view.publication_display||'';
 const match=text.match(/^(≈ )?\d{4}-\d{2}-\d{2}(?: \d{2}:\d{2}(?: MYT)?)?/);
 return {text:match?match[0]:(!record.published_label&&!record.published_at?'Not captured':text),tooltip:[record.published_label||record.published_at||'No source date',view.publication_basis,view.publication_precision].join(' · ')};
}
