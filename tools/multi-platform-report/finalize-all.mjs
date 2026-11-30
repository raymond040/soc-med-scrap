// Finalize every platform's open A/B run under ROOT_BASE (default /home/claude) and copy per-platform outputs.
// Usage: node finalize-all.mjs <root_base> <out_dir> [--fill-synthetic]   (--fill-synthetic is for rehearsal copies ONLY)
import fs from 'node:fs';
import {readJSON} from '/home/claude/repo/packages/core/src/io.mjs';
import {createBrowserLane} from '/home/claude/repo/packages/core/scripts/browser-lane.mjs';
import {browserLifecycle} from '/home/claude/repo/platforms/threads/scripts/browser-lane.mjs';
import {canonical} from '/home/claude/repo/packages/core/src/core.mjs';
import {handlingRecommendation,handlingLabels} from '/home/claude/repo/packages/core/src/handling.mjs';
import {compactPublication} from '/home/claude/repo/packages/core/src/presentation.mjs';
import {sourceLinks} from '/home/claude/repo/packages/core/src/source-links.mjs';
const [base='/home/claude',out='/tmp/pulse-out',flag]=process.argv.slice(2);
const A=['Shopee Malaysia refund','Shopee Malaysia scam','Shopee Malaysia delivery','Shopee Malaysia customer service','Shopee Malaysia seller','Shopee Malaysia ShopeePay','Shopee Malaysia SPX','Shopee Malaysia complaint'];
const B=['shopee refund lambat','kena tipu shopee','barang tak sampai shopee','customer service shopee teruk','parcel hilang shopee','spx lambat','shopeepay duit hilang','aduan shopee'];
const Q=[...A,...B].map(q=>({label:q,q,search_mode:'KEYWORD'}));
const lane=p=>p==='threads'?browserLifecycle({root:base+'/threads-live',queries:Q}):createBrowserLane({platform:p,project:'/home/claude/repo/platforms/'+p,root:base+'/'+p+'-live',queries:Q}).lc;
const fake={threads:i=>'/@synthetic_user'+i+'/post/SYNTH'+String(i).padStart(4,'0'),x:i=>'/synthetic'+i+'/status/'+(1990000000000000000n+BigInt(i)),tiktok:i=>'https://www.tiktok.com/@synthetic'+i+'/video/'+(7990000000000000000n+BigInt(i)),youtube:i=>'/watch?v=SYNTH'+String(i).padStart(6,'0')};
const result={};
for(const p of ['threads','x','tiktok','youtube']){
 const root=base+'/'+p+'-live';
 if(!fs.existsSync(root+'/control/active-run.json')){result[p]={error:'no open run'};continue;}
 const lc=lane(p),led=readJSON(readJSON(root+'/control/active-run.json').ledger);
 if(flag==='--fill-synthetic'){let i=0;for(const q of led.queries.filter(q=>q.status==='pending'))lc.checkpoint({query:q.query,observed_at:new Date().toISOString(),publication_browser_offset_minutes:480,status:'complete',reason:'SYNTHETIC REHEARSAL DATA',cards:[0,1,2].map(()=>{i++;return {href:fake[p](i),text:(i%2?'SYNTHETIC: Shopee refund rejected after 3 weeks, filing at TTPM tomorrow ':'SYNTHETIC: barang tak sampai, refund lambat ')+i,published_label:'2h',likes_label:String(i)};})});}
 const pending=readJSON(readJSON(root+'/control/active-run.json').ledger).queries.filter(q=>q.status==='pending').map(q=>q.query);
 const plan=lc.translationPlan();
 const trFile='/tmp/pulse-tr/'+p+'.json',translations=fs.existsSync(trFile)?readJSON(trFile):[];
 const s=lc.finalize({translations});
 fs.mkdirSync(out+'/'+p,{recursive:true});
 for(const [src,dst] of [['running/dashboard.html','dashboard.html'],['running/tracker.csv','tracker.csv'],['running/digest.md','digest.md'],['runs/'+s.run_id+'.md','run-summary.md']])fs.copyFileSync(root+'/'+src,out+'/'+p+'/'+dst);
 // Posts seen in THIS run (from the run's own observations), joined with triage + workflow from the master.
 const st=readJSON(root+'/state.json'),obs=readJSON(root+'/runs/'+s.run_id+'.observations.json'),seen=new Map();
 for(const o of obs){const id=canonical(o.url).id;if(!seen.has(id))seen.set(id,new Set());seen.get(id).add(o.query);}
 const before=new Set(Object.keys(readJSON(root+'/runs/'+s.run_id+'.before.json').posts??{}));
 const rows=[...seen].map(([id,qs])=>{const post=st.posts[id],a=post.analysis,h=handlingRecommendation(post),pub=compactPublication(post.latest);
  return {platform:p,id,url:sourceLinks(post.latest).direct??post.latest.url,queries:[...qs],styles:[...new Set([...qs].map(q=>A.includes(q)?'A_prefix':'B_malay'))],
   new_in_this_run:!before.has(id),priority:a.priority,topic:a.operational_topic,market:a.market,sentiment:a.sentiment,handling:h.decision,handling_label:handlingLabels[h.decision],handling_reason:h.reason,
   published:pub.text,likes:post.latest.likes,text:post.latest.text,english:post.translation_en?.text??(post.latest.text),synthetic:/^SYNTHETIC/.test(post.latest.text)};});
 fs.writeFileSync(out+'/'+p+'/run-posts.json',JSON.stringify(rows));
 const ledgerQ=readJSON(root+'/runs/'+s.run_id+'.json').queries.map(q=>({query:q.query,style:A.includes(q.query)?'A_prefix':'B_malay',status:q.status,readable:q.readable_observations??0,reason:q.reason??''}));
 fs.writeFileSync(out+'/'+p+'/run-queries.json',JSON.stringify(ledgerQ));
 result[p]={run_id:s.run_id,coverage:s.coverage,counts:s.counts,pending_at_finalize:pending,translation_items_untranslated:plan.items.length};
}
fs.writeFileSync(out+'/finalize-result.json',JSON.stringify(result,null,1));console.log(JSON.stringify(result,null,1));
