// Official Threads Graph API client for keyword/topic-tag search.
// Docs: https://developers.facebook.com/documentation/threads/keyword-search
// - The access token is read by the caller from THREADS_ACCESS_TOKEN and is never logged or written to disk.
// - No retries. A restriction is classified, persisted by the caller, and collection stops.
// - Pagination only follows `paging.cursors.after` on the configured API host; repeated cursors stop the loop.

const API_HOSTS=new Set(['graph.threads.net','graph.threads.com']);
const SEARCH_TYPES=new Set(['TOP','RECENT']);
const SEARCH_MODES=new Set(['KEYWORD','TAG']);
const MEDIA_TYPES=new Set(['TEXT','IMAGE','VIDEO']);

export function apiBase(raw){
 const u=new URL(raw);
 if(u.protocol!=='https:'||!API_HOSTS.has(u.hostname)||u.username||u.password||u.search||u.hash)throw Error('api_base must be https://graph.threads.net or graph.threads.com with a version path');
 if(!/^\/v\d+\.\d+$/.test(u.pathname))throw Error('api_base must end with a version such as /v1.0');
 return u.origin+u.pathname;
}

// Builds the request URL. The token is added last and the returned `safe` URL omits it (for ledgers/logs).
export function buildSearchUrl(base,{q,search_type='RECENT',search_mode='KEYWORD',media_type,since,until,limit=25,after,fields},token){
 const text=String(q??'').trim();
 if(!text||text.length>200)throw Error('Query must be 1-200 characters');
 if(!SEARCH_TYPES.has(search_type))throw Error('search_type must be TOP or RECENT');
 if(!SEARCH_MODES.has(search_mode))throw Error('search_mode must be KEYWORD or TAG');
 if(media_type!=null&&!MEDIA_TYPES.has(media_type))throw Error('media_type must be TEXT, IMAGE or VIDEO');
 if(!Number.isInteger(limit)||limit<1||limit>100)throw Error('limit must be 1-100');
 const u=new URL(apiBase(base)+'/keyword_search');
 u.searchParams.set('q',text);u.searchParams.set('search_type',search_type);u.searchParams.set('search_mode',search_mode);
 if(media_type)u.searchParams.set('media_type',media_type);
 if(since!=null)u.searchParams.set('since',String(since));
 if(until!=null)u.searchParams.set('until',String(until));
 u.searchParams.set('limit',String(limit));
 if(fields)u.searchParams.set('fields',fields);
 if(after)u.searchParams.set('after',after);
 const safe=u.toString();
 if(token)u.searchParams.set('access_token',token);
 return {url:u.toString(),safe};
}

// Maps a Graph API failure to the shared restriction categories used by the access gate.
// Returns {kind:'blocked',category} for anything that must stop collection until a human reviews,
// or {kind:'failed'} for transient/unclear failures that end only this query.
export function classifyError({status,body}){
 const err=body&&typeof body==='object'?body.error:null;
 const code=Number(err?.code),sub=Number(err?.error_subcode);
 const detail=err?`code ${Number.isFinite(code)?code:'?'}${Number.isFinite(sub)?'/'+sub:''} ${String(err.type??'').slice(0,40)}`.trim():`http ${status}`;
 if(status===401||code===190||code===102)return {kind:'blocked',category:'login_required',detail};
 if(status===429||[4,17,32,613].includes(code)||(code>=80000&&code<81000))return {kind:'blocked',category:'rate_limit',detail};
 if(code===368)return {kind:'blocked',category:'access_restricted',detail}; // temporarily blocked for policy reasons
 if(status===403||code===10||(code>=200&&code<300))return {kind:'blocked',category:'access_restricted',detail};
 if(status>=500||!status)return {kind:'failed',detail};
 return {kind:'failed',detail};
}

export function normalizeTimestamp(v){
 // Graph API returns e.g. 2023-10-17T05:42:03+0000; core expects an explicit +HH:MM offset.
 const s=String(v??'');
 const m=s.match(/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?)(Z|[+-]\d{2}:?\d{2})$/);
 if(!m)return null;
 const off=m[2]==='Z'?'Z':m[2].replace(/^([+-]\d{2}):?(\d{2})$/,'$1:$2');
 return m[1]+off;
}

// One search query, up to maxPages pages. Never throws for API/network errors; returns a result object.
export async function searchQuery({base,token,params,maxPages=2,fetcher=fetch,timeoutMs=20000,sleep=ms=>new Promise(r=>setTimeout(r,ms)),gapMs=0,beforeRequest=async()=>{}}){
 if(!token)throw Error('THREADS_ACCESS_TOKEN is required');
 if(!Number.isInteger(maxPages)||maxPages<1||maxPages>10)throw Error('maxPages must be 1-10');
 const items=[],requests=[],seen=new Set();let after=null,pages=0,truncated=false;
 for(;pages<maxPages;){
  if(pages>0&&gapMs)await sleep(gapMs);
  await beforeRequest();
  const {url,safe}=buildSearchUrl(base,{...params,after},token);
  const started=new Date().toISOString();
  let status=0,body=null;
  try{
   const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),timeoutMs);
   let res;try{res=await fetcher(url,{headers:{accept:'application/json'},signal:ctrl.signal});}finally{clearTimeout(timer);}
   status=res.status;const type=String(res.headers?.get?.('content-type')??'');const text=await res.text();
   if(!/json/i.test(type)&&!/^\s*[{[]/.test(text)){requests.push({at:started,url:safe,status,result:'non_json'});return {status:'failed',reason:'Non-JSON response (http '+status+')',items,requests,pages};}
   body=JSON.parse(text);
  }catch(e){
   requests.push({at:started,url:safe,status,result:'network_error'});
   return {status:'failed',reason:e.name==='AbortError'?'Request timed out':'Network/parse error',items,requests,pages};
  }
  pages++;
  if(status<200||status>=300||body?.error){
   const c=classifyError({status,body});requests.push({at:started,url:safe,status,result:c.kind,detail:c.detail});
   if(c.kind==='blocked')return {status:'blocked',category:c.category,reason:c.detail,items,requests,pages};
   return {status:pages>1?'partial':'failed',reason:c.detail,items,requests,pages};
  }
  if(!Array.isArray(body?.data)){requests.push({at:started,url:safe,status,result:'bad_shape'});return {status:'failed',reason:'Response has no data array',items,requests,pages};}
  requests.push({at:started,url:safe,status,result:'ok',count:body.data.length});
  items.push(...body.data);
  const next=body.paging?.cursors?.after;
  if(!next||!body.data.length||!body.paging?.next)break;
  if(seen.has(next)){truncated=true;break;}
  seen.add(next);after=next;
  if(pages>=maxPages&&body.paging?.next)truncated=true;
 }
 return {status:truncated?'complete_capped':'complete',items,requests,pages};
}
