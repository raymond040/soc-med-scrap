// Platform registry. Each platform supplies: how a post URL becomes a canonical ID,
// how a reviewer finds the post again, and the labels shown in reports.
// Adding a platform = adding one entry here + a collector in platforms/<name>.
// XHS behaviour is unchanged from platforms/xhs/src/core.mjs (verified by the copied XHS suites).
import {createHash} from 'node:crypto';
const hash=s=>createHash('sha256').update(s).digest('hex');

function baseCheck(u,label){
 if(!['https:','http:'].includes(u.protocol)||u.username||u.password||u.port) throw Error('Not an allowed '+label+' note URL');
}

const XHS_HOSTS=new Set(['xiaohongshu.com','www.xiaohongshu.com','rednote.com','www.rednote.com','xhslink.com','www.xhslink.com']);
const THREADS_HOSTS=new Set(['threads.com','www.threads.com','threads.net','www.threads.net']);
// Threads shortcodes are case-sensitive base64-style codes. Never lowercase them.
const THREADS_CODE=/^[A-Za-z0-9_-]{5,64}$/;
const THREADS_HANDLE=/^[A-Za-z0-9._]{1,30}$/;

export const PLATFORMS={
 xhs:{
  key:'xhs',label:'XHS',article:'an',brand:'XHS PULSE',corpusNoun:'XHS posts',
  defaultBase:'https://www.rednote.com',
  hosts:XHS_HOSTS,
  resolve(u){
   baseCheck(u,'XHS');
   const m=u.pathname.match(/^\/(?:(?:en|zh)\/)?(?:explore|search_result|discovery\/item)\/([a-f0-9]{24})(?:\/|$)/i);
   if(m) return {id:'xhs:'+m[1].toLowerCase(),url:'https://www.xiaohongshu.com/explore/'+m[1].toLowerCase(),identity_quality:'note_id'};
   if(u.hostname.endsWith('xhslink.com')&&/^\/[A-Za-z0-9/_-]+$/.test(u.pathname)) return {id:'short:'+hash(u.hostname+u.pathname).slice(0,24),url:'https://xhslink.com'+u.pathname,identity_quality:'unresolved_short_link'};
   throw Error('URL is not a supported note permalink; resolve it manually first');
  },
  links(record){
   const origin=/rednote/i.test(record.source??'')?'https://www.rednote.com':'https://www.xiaohongshu.com';
   const text=String(record.text??'').trim();
   const titleOnly=/title_only/.test(record.capture_scope??'');
   const query=(titleOnly&&text?text:String(record.query??'').trim()||text.split('\n')[0]||'Shopee').slice(0,300);
   const search=origin+'/search_result?keyword='+encodeURIComponent(query);
   const id=String(record.id??'').match(/^xhs:([a-f0-9]{24})$/i)?.[1];
   return {search,query,direct:id?origin+'/explore/'+id:null,search_label:/rednote/.test(origin)?'RedNote':'XHS'};
  }
 },
 threads:{
  key:'threads',label:'Threads',article:'a',brand:'THREADS PULSE',corpusNoun:'Threads posts',
  defaultBase:'https://www.threads.com',
  hosts:THREADS_HOSTS,
  // Accepted: /@handle/post/CODE, /t/CODE (query strings and trailing segments such as /media are dropped).
  // identity_quality 'note_id' = stable native post ID (same meaning as XHS). Identity is the shortcode only, so the same post seen under threads.net and threads.com, or after a
  // handle rename, is one record. The stored link keeps the handle because the API-issued permalink is the
  // only link form verified to open; no separate author field is stored.
  resolve(u){
   baseCheck(u,'Threads');
   let m=u.pathname.match(/^\/@([^/]+)\/post\/([^/]+)(?:\/|$)/);
   if(m&&THREADS_HANDLE.test(m[1])&&THREADS_CODE.test(m[2])) return {id:'threads:'+m[2],url:'https://www.threads.com/@'+m[1]+'/post/'+m[2],identity_quality:'note_id'};
   m=u.pathname.match(/^\/t\/([^/]+)(?:\/|$)/);
   if(m&&THREADS_CODE.test(m[1])) return {id:'threads:'+m[1],url:'https://www.threads.com/t/'+m[1],identity_quality:'note_id'};
   throw Error('URL is not a supported Threads post permalink');
  },
  links(record){
   const query=(String(record.query??'').trim()||'Shopee').slice(0,300);
   const direct=/^threads:/.test(String(record.id??''))&&/^https:\/\/www\.threads\.com\//.test(String(record.url??''))?record.url:null;
   return {search:'https://www.threads.com/search?q='+encodeURIComponent(query),query,direct,search_label:'Threads'};
  }
 }
};

export function platformForHost(hostname){return Object.values(PLATFORMS).find(p=>p.hosts.has(hostname))??null;}
export function platformForId(id){const key=String(id??'').split(':')[0];return PLATFORMS[key==='short'?'xhs':key]??null;}
export function resolveUrl(raw){
 const u=new URL(String(raw));
 const p=platformForHost(u.hostname);
 if(!p) throw Error('Not an allowed note URL: no registered platform for '+u.hostname);
 return p.resolve(u);
}
// Report branding: explicit platform wins, else the first post's ID prefix, else XHS (historical default).
export function platformForPosts(posts,explicit){
 if(explicit&&PLATFORMS[explicit]) return PLATFORMS[explicit];
 for(const p of posts??[]){const hit=platformForId(p?.id);if(hit)return hit;}
 return PLATFORMS.xhs;
}
