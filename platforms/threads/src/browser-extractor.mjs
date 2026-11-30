// Read-only DOM expression for a Threads search-results page, mirroring the XHS extractor.
// Run it only after a fresh snapshot shows loading has finished. It reads what is already visible:
// no clicks, no scrolling, no network requests, no page changes. First 12 visible posts maximum.
//
// Structure assumptions (UNVERIFIED until the first supervised run; compare against the live page):
//   - each post shows its time as <a href="/@handle/post/CODE"><time datetime="ISO">2h</time></a>
//   - the post block is the largest ancestor of that link containing no other post's link
//   - a quoted (embedded) post has no Like button of its own
//   - like count sits in the button holding svg[aria-label="Like"] (English UI only)
// If the page differs, report partial/failed with the reason rather than inventing fields.
export const MAX_POSTS=12;
export function threadsExtract(MAX){
const visible=e=>!!e&&e.getClientRects().length>0;
const re=/^(?:https:\/\/(?:www\.)?threads\.(?:com|net))?\/@([A-Za-z0-9._]{1,30})\/post\/([A-Za-z0-9_-]{5,64})(?:[\/?#]|$)/;
const codeOf=a=>{const m=(a&&a.getAttribute('href')||'').match(re);return m?{handle:m[1],code:m[2]}:null;};
const codesIn=el=>{const s=new Set();for(const a of el.querySelectorAll('a[href*="/post/"]')){const c=codeOf(a);if(c)s.add(c.code);}return s;};
const cards=[],seen=new Set();let times=0;
for(const t of document.querySelectorAll('time[datetime]')){
 if(!visible(t))continue;times++;
 const a=t.closest('a[href*="/post/"]'),c=codeOf(a);
 if(!c||seen.has(c.code))continue;
 seen.add(c.code);
 const climb=(allowForeign)=>{let box=a,depth=0,foreign=null;
  while(box.parentElement&&depth<15){const p=box.parentElement,f=[...codesIn(p)].filter(x=>x!==c.code);
   if(f.length>allowForeign||(foreign&&f[0]!==foreign))break;if(f.length)foreign=f[0];box=p;depth++;}
  return {box,foreign};};
 const label=(t.innerText||'').trim();
 const drop=new Set([c.handle,'@'+c.handle,label,'Verified','Translate','More','Follow','·']);
 const clean=el=>(el.innerText||'').split('\n').map(x=>x.trim()).filter(x=>x&&!drop.has(x)&&!/^[\d.,]+\s*[KMkm万]?$/.test(x));
 let {box}=climb(0),lines=clean(box);
 // Quote posts: the outer post's own text sits above an embedded quoted post. Accept a wider block only when it
 // holds exactly one foreign post and one action bar (embeds have no Like button); strip the quoted post's lines.
 if(!lines.length){const r=climb(1);
  if(r.foreign&&r.box.querySelectorAll('svg[aria-label="Like"]').length===1){
   const qa=[...r.box.querySelectorAll('a[href*="/post/"]')].find(x=>codeOf(x)?.code===r.foreign);
   let qb=qa;while(qb&&qb.parentElement&&qb.parentElement!==r.box&&![...codesIn(qb.parentElement)].includes(c.code))qb=qb.parentElement;
   const quoted=new Set(qb?(qb.innerText||'').split('\n').map(x=>x.trim()):[]);
   lines=clean(r.box).filter(x=>!quoted.has(x));box=r.box;}}
 const likeIcon=box.querySelector('svg[aria-label="Like"]');
 const likeBtn=likeIcon&&likeIcon.closest('[role="button"]');
 const likes=likeBtn&&visible(likeBtn)?(likeBtn.innerText||'').trim():'';
 cards.push({href:'/@'+c.handle+'/post/'+c.code,text:lines.join('\n').slice(0,3000),likes_label:/^[\d.,]+\s*[KMkm万]?$/.test(likes)?likes:'',published_label:label,published_at:t.getAttribute('datetime')||''});
 if(cards.length>=MAX)break;
}
return {observed_at:new Date().toISOString(),publication_browser_offset_minutes:-new Date().getTimezoneOffset(),visible_time_elements:times,cards};
}
export const expression='('+threadsExtract.toString()+')('+MAX_POSTS+')';
if(process.argv[1]?.endsWith('/browser-extractor.mjs'))console.log(expression);
