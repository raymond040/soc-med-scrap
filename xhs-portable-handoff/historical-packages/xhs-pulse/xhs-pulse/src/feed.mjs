// Only an explicitly approved export/feed owned by your organization or licensed vendor.
// This is NOT an XHS search endpoint. It never signs requests or reads browser cookies.
export async function fetchFeed(url,{approved=false,maxPages=20,maxBytes=20000000,fetcher=fetch,token=null,minPauseMs=2000,maxPauseMs=5000,sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms)),random=Math.random}={}){
 if(!approved)throw Error('Set --approved-feed only after approving the supplier, rights, and export contract');
 const start=new URL(url);if(start.protocol!=='https:')throw Error('Approved feed must use HTTPS');
 if(start.username||start.password||start.hash)throw Error('Feed URL must not contain credentials or fragments');
 if(/(^|\.)(xiaohongshu\.com|rednote\.com|xhslink\.com)$/.test(start.hostname))throw Error('Direct XHS endpoints are unsupported; use a permitted export feed');
 if(!Number.isInteger(maxPages)||maxPages<1||maxPages>20)throw Error('Feed maxPages must be 1–20');
 if(!Number.isFinite(minPauseMs)||!Number.isFinite(maxPauseMs)||minPauseMs<2000||maxPauseMs<minPauseMs||maxPauseMs>60000)throw Error('Feed pauses must be 2000–60000ms, max >= min');
 const all=[],cursors=new Set();let cursor=null,total=0;
 for(let page=0;page<maxPages;page++){
  // Jitter spreads load; it does not impersonate a person or evade detection.
  if(page>0){const value=random();if(!Number.isFinite(value)||value<0||value>=1)throw Error('Invalid pacing random value');await sleep(Math.floor(minPauseMs+(maxPauseMs-minPauseMs)*value));}
  const u=new URL(start);if(cursor)u.searchParams.set('cursor',cursor);
  const headers={accept:'application/json'};if(token)headers.authorization='Bearer '+token;
  const r=await fetcher(u,{headers,redirect:'error',signal:AbortSignal.timeout(30000)});
  if(!r.ok){
   const e=new Error('Approved feed HTTP '+r.status+'; stopped without retry; no checkpoint committed');
   e.status=r.status;e.action=[401,403].includes(r.status)?'stop_and_review_access':r.status===429?'stop_and_respect_provider_cooldown':'stop_and_review_error';
   if(r.status===429){const raw=r.headers.get('retry-after');const seconds=typeof raw==='string'&&/^\d+$/.test(raw)?Number(raw):null;e.retry_after_seconds=Number.isSafeInteger(seconds)?seconds:null;e.retry_after_date=raw&&seconds===null&&Number.isFinite(Date.parse(raw))?new Date(raw).toISOString():null;}
   throw e;
  }
  if(!(r.headers.get('content-type')??'').includes('application/json'))throw Error('Feed returned non-JSON');
  const text=await r.text();total+=new TextEncoder().encode(text).length;if(total>maxBytes)throw Error('Feed exceeded byte limit');
  const body=JSON.parse(text);if(body.success===false||body.error||body.code&& ![0,200,'0','200','OK'].includes(body.code))throw Error('Feed business error; inspect supplier contract');
  if(!Array.isArray(body.records))throw Error('Feed contract requires {records:[], next_cursor:null|string}');
  all.push(...body.records);cursor=body.next_cursor??null;
  if(cursor===null||cursor==='')return {records:all,pages:page+1};
  if(typeof cursor!=='string'||cursors.has(cursor))throw Error('Invalid/repeated feed cursor');cursors.add(cursor);
 }
 throw Error('Feed page limit reached before completion; no partial ingestion');
}
