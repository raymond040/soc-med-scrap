// Builds a read-only DOM expression that reads the first N visible result cards on a search page.
// Used by the browser lanes (X, TikTok, YouTube). It never clicks, scrolls, types, fetches or edits the page.
//
// Per-platform settings live in platforms/<name>/config/browser.json -> "extractor":
//   seedSelector   CSS for one result card (optional). If nothing matches, falls back to link-anchored climbing.
//   linkSelector   CSS for candidate post links inside a card.
//   idRegex        Regex source; group "id" = post ID, optional group "handle".
//   hrefTemplate   How to rebuild a clean href from named groups, e.g. "/{handle}/status/{id}".
//   textSelectors  CSS list; the distinct visible texts found (in order) become the captured text.
//   textMode       "all" (default) joins every match; "first" keeps only the first (e.g. skip a quoted post's text).
//   likeSelector   CSS for the like counter (optional). Only numeric-looking values are kept.
//   timeSelector   CSS for an element with a machine-readable datetime attribute (optional).
//   labelPattern   Regex source for a visible relative date label, e.g. "3 days ago" (optional).
// All of these are templates that must be checked against the live page on the first supervised run.
const COUNT_RE='^[\\d.,]+\\s*[KMBkmb万千]?$';

export function validateExtractorConfig(c){
 for(const k of ['linkSelector','idRegex','hrefTemplate','textSelectors'])if(c?.[k]==null)throw Error('extractor.'+k+' is required');
 const re=new RegExp(c.idRegex);if(!/\(\?<id>/.test(c.idRegex))throw Error('idRegex needs a named group (?<id>...)');
 if(!Array.isArray(c.textSelectors)||!c.textSelectors.length)throw Error('textSelectors must be a non-empty list');
 if(c.labelPattern)new RegExp(c.labelPattern,'i');
 if(c.textMode!=null&&!['all','first'].includes(c.textMode))throw Error('textMode must be all or first');
 for(const k of c.hrefTemplate.match(/\{(\w+)\}/g)??[])if(!c.idRegex.includes('(?<'+k.slice(1,-1)+'>'))throw Error('hrefTemplate uses '+k+' but idRegex has no such group');
 void re;return c;
}

// The page-side function. Self-contained (no closures) so it can be injected by chrome.scripting or stringified.
export function cardExtract(cfg,MAX){
 const idRe=new RegExp(cfg.id),countRe=/^[\d.,]+\s*[KMBkmb万千]?$/,labelRe=cfg.label?new RegExp(cfg.label,'i'):null;
 const visible=e=>!!e&&e.getClientRects().length>0;
 const parse=a=>{const m=(a&&a.getAttribute('href')||'').match(idRe);return m&&m.groups&&m.groups.id?m.groups:null;};
 const idsIn=el=>{const s=new Set();for(const a of el.querySelectorAll(cfg.link)){const g=parse(a);if(g)s.add(g.id);}return s;};
 const leaves=el=>[el,...el.querySelectorAll('*')].filter(x=>visible(x)&&!x.children.length);
 const pickLink=box=>{const links=[...box.querySelectorAll(cfg.link)].filter(a=>parse(a));if(!links.length)return null;
  if(cfg.time){const withTime=links.find(a=>a.querySelector(cfg.time));if(withTime)return withTime;}return links[0];};
 let mode='seed',boxes=cfg.seed?[...document.querySelectorAll(cfg.seed)].filter(visible):[];
 if(!boxes.length){mode='link_climb';boxes=[];const seen=new Set();
  for(const a of document.querySelectorAll(cfg.link)){if(!visible(a))continue;const g=parse(a);if(!g||seen.has(g.id))continue;seen.add(g.id);
   let box=a,d=0;while(box.parentElement&&d<15){const ids=idsIn(box.parentElement);if(ids.size>1)break;box=box.parentElement;d++;}boxes.push(box);}}
 const cards=[],seen=new Set();
 for(const box of boxes){
  const a=pickLink(box),g=parse(a);if(!g||seen.has(g.id))continue;seen.add(g.id);
  const texts=[];for(const sel of cfg.text)for(const el of box.querySelectorAll(sel)){if(!visible(el))continue;const t=(el.innerText||'').trim();if(t&&!texts.includes(t))texts.push(t);}
  const kept=cfg.textMode==='first'?texts.slice(0,1):texts;
  const likeEl=cfg.like?[...box.querySelectorAll(cfg.like)].find(visible):null,likes=likeEl?(likeEl.innerText||'').trim():'';
  const timeEl=cfg.time?[...box.querySelectorAll(cfg.time)].find(visible):null;
  let label=timeEl?(timeEl.innerText||'').trim():'';
  if(!label&&labelRe){const hit=leaves(box).find(x=>labelRe.test((x.innerText||'').trim()));label=hit?(hit.innerText||'').trim():'';}
  cards.push({href:cfg.href.replace(/\{(\w+)\}/g,(_,k)=>g[k]||''),text:kept.join('\n').slice(0,3000),likes_label:countRe.test(likes)?likes:'',published_label:label,published_at:timeEl&&timeEl.getAttribute('datetime')||''});
  if(cards.length>=MAX)break;
 }
 return {observed_at:new Date().toISOString(),publication_browser_offset_minutes:-new Date().getTimezoneOffset(),container_mode:mode,result_cards_seen:boxes.length,cards};
}
export function pageConfig(c){
 return {seed:c.seedSelector??null,link:c.linkSelector,id:c.idRegex,href:c.hrefTemplate,text:c.textSelectors,textMode:c.textMode??'all',like:c.likeSelector??null,time:c.timeSelector??null,label:c.labelPattern??null};
}
export function buildCardExtractor(cfg,max=12){
 validateExtractorConfig(cfg);
 return '('+cardExtract.toString()+')('+JSON.stringify(pageConfig(cfg))+','+max+')';
}
