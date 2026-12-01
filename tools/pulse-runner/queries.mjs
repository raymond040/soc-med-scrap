// Builds each platform's search list: MY-specific ANCHORS × ISSUE terms from the XHS taxonomy
// (packages/core/config/issue-taxonomy.json — 22 categories, 113 English + 101 Malay terms).
// One source for the extension (what to search) and ingest (what was planned), so reports stay comparable.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const HERE=path.dirname(fileURLToPath(import.meta.url)),REPO=path.resolve(HERE,'../..');
export const CFG=JSON.parse(fs.readFileSync(HERE+'/queries.json','utf8'));
const TAX=JSON.parse(fs.readFileSync(REPO+'/packages/core/config/issue-taxonomy.json','utf8'));
export const MODES=['hourly','core','sweep','exhaustive'];
const quote=t=>/\s/.test(t)&&!/^".*"$/.test(t)?'"'+t+'"':t;

// Terms per category for a mode: core/sweep = first English + first Malay term; exhaustive = all English + Malay terms.
function terms(cat,mode){
 const en=cat.en??[],ms=cat.ms??[];
 return mode==='exhaustive'?[...new Set([...en,...ms])]:[...new Set([en[0],ms[0]].filter(Boolean))];
}
function categories(mode){
 const ids=mode==='core'?CFG.core_categories:TAX.categories.map(c=>c.id);
 return TAX.categories.filter(c=>ids.includes(c.id));
}
// Anchors used in combinations. core/sweep use the primary anchors; exhaustive uses every anchor.
function comboAnchors(platform,mode){
 return CFG.anchors.filter(a=>(a.platforms??['threads','x','tiktok','youtube']).includes(platform)&&(mode==='exhaustive'||a.primary));
}
function allAnchors(platform){return CFG.anchors.filter(a=>(a.platforms??['threads','x','tiktok','youtube']).includes(platform));}

export function buildQueries(platform,mode){
 if(!MODES.includes(mode))throw Error('mode must be one of '+MODES.join(', '));
 const out=[],seen=new Set();
 const add=(q,meta)=>{if(seen.has(q))return;seen.add(q);out.push({label:q,q,...meta});};
 // hourly: newest posts naming any Malaysia anchor. Issue terms are not needed for recency; triage assigns the issue.
 if(mode==='hourly'){
  if(!(CFG.hourly_platforms??['threads','x','tiktok','youtube']).includes(platform))return out;
  if(platform==='x'&&CFG.x_or_grouping){add('('+allAnchors('x').map(x=>x.q).join(' OR ')+')',{anchor:'all (OR)',category:'(anchor only)'});return out;}
  for(const x of allAnchors(platform))add(x.q,{anchor:x.id,category:'(anchor only)'});return out;
 }
 // 1) Every anchor alone, newest first: catches any recent post that names Shopee MY, whatever the issue.
 for(const a of allAnchors(platform))add(a.q,{anchor:a.id,category:'(anchor only)'});
 const cats=categories(mode);
 if(platform==='x'&&CFG.x_or_grouping){
  // 2x) X supports OR: one search per category covers every anchor × every term of that category.
  const anchorPart='('+allAnchors('x').map(a=>a.q).join(' OR ')+')';
  for(const c of cats){
   let group=[];const flush=()=>{if(group.length)add(anchorPart+' ('+group.join(' OR ')+')',{anchor:'all (OR)',category:c.id});group=[];};
   for(const t of terms(c,mode==='core'?'core':'exhaustive')){
    const next=[...group,quote(t)];
    if((anchorPart+' ('+next.join(' OR ')+')').length>CFG.x_max_query_chars){flush();group=[quote(t)];}else group=next;
   }
   flush();
  }
  return out;
 }
 // 2) Anchor × issue term combinations.
 for(const c of cats)for(const t of terms(c,mode))for(const a of comboAnchors(platform,mode))add(a.q+' '+quote(t),{anchor:a.id,category:c.id});
 return out;
}
export function mustMatch(){return new RegExp(CFG.must_match.pattern,CFG.must_match.flags);}
export function estimateMinutes(platform,mode,gapMs){return Math.round(buildQueries(platform,mode).length*gapMs/60000);}
