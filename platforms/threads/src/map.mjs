// Threads API item -> capture card (input to the core lifecycle checkpoint) -> observation (input to core ingest).
// Only fields needed for triage are kept. `username` is used once to exclude the token owner's own posts and is
// never stored; the permalink keeps the handle because it is the only API-issued link verified to open.
import {normalizeTimestamp} from './threads-api.mjs';

export function toCards(items,{ownerUsername=null}={}){
 const cards=[];let own=0,no_text=0;
 for(const it of items){
  if(!it||typeof it!=='object')continue;
  if(ownerUsername&&it.username&&String(it.username).toLowerCase()===String(ownerUsername).toLowerCase()){own++;continue;}
  const text=String(it.text??'').trim();
  if(!text)no_text++;
  cards.push({
   href:it.permalink??null,
   text,
   published_at:normalizeTimestamp(it.timestamp),
   media_type:['TEXT','IMAGE','VIDEO','CAROUSEL_ALBUM','AUDIO','REPOST_FACADE'].includes(it.media_type)?it.media_type:'UNKNOWN',
   is_reply:it.is_reply===true,
   is_quote_post:it.is_quote_post===true
  });
 }
 return {cards,excluded_own_posts:own,without_text:no_text};
}

// Lifecycle observation hook (see packages/core/scripts/run-lifecycle.mjs).
export function observation({card,raw,query,url,text}){
 const kind=[card.media_type&&card.media_type!=='TEXT'?card.media_type.toLowerCase()+' post':'text post',card.is_reply?'reply':null,card.is_quote_post?'quote':null].filter(Boolean).join(', ');
 return {
  url,text,query,observed_at:raw.observed_at,
  likes:null,likes_label:'',comments:null,
  published_label:'',published_at:card.published_at??null,
  publication_precision:card.published_at?'exact':'',publication_basis:card.published_at?'platform_api_timestamp':'',
  publication_browser_offset_minutes:null,
  capture_scope:'api_post_text',source:'threads_api_keyword_search',
  evidence_ref:'Threads API keyword_search result ('+kind+'); post text only. Images/video, replies and engagement counts not collected.'
 };
}
