import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
export function buildQueries(taxonomy,legacy=[]){
 const out=[],seen=new Map(),key=q=>q.normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
 function add(query,meta={}){const k=key(query);if(seen.has(k)){const q=seen.get(k);if(meta.seed_id){q.seed_refs??=[];if(!q.seed_refs.includes(meta.seed_id))q.seed_refs.push(meta.seed_id);}if(meta.legacy_id)q.legacy_id=meta.legacy_id;return;}const q={id:`Q${String(out.length+1).padStart(4,'0')}`,query:query.trim(),cadence:'rotation_candidate_not_scheduled',owner:'CS/SM duty — assign named PIC',surface:'XHS/RedNote UI search; record domain, actual sort/filter/account and completion',note:'Candidate literal search, not Boolean AND. Not executed or exhaustive. Retain unknown/non-MY content for review; SPX/TTPM alone may be unrelated to Shopee.',...meta};out.push(q);seen.set(k,q);}
 const order=taxonomy.language_order??['en','ms','zh_hans','zh_hant'];
 function legacyLanguage(q){if(/[\u3400-\u9fff]/u.test(q.query))return /[蝦訴貨]/u.test(q.query)?'zh_hant':'zh_hans';return /aduan|bayaran|barang|ditolak/i.test(q.query)?'ms':'en';}
 for(const language of order){
  for(const seed of taxonomy.priority_queries??[]){for(const query of language==='en'?[seed.exact]:(seed[language]??[]))add(query,{category:'user_priority',language,lane:'user_priority',seed_id:seed.seed_id});}
  const brand=language==='en'?'Shopee':language==='zh_hans'?'虾皮':language==='zh_hant'?'蝦皮':null;
  if(brand)add(brand,{category:'brand_only',language,lane:'broad_baseline',cadence:'hourly_pilot_candidate'});
  for(const category of taxonomy.categories)for(const phrase of category[language]??[]){
   add(`Shopee ${phrase}`,{category:category.id,language,lane:'issue_rotation'});
   if(language==='zh_hans')add(`虾皮 ${phrase}`,{category:category.id,language,lane:'alias_rotation'});
   if(language==='zh_hant')add(`蝦皮 ${phrase}`,{category:category.id,language,lane:'alias_rotation'});
  }
  for(const q of legacy.filter(q=>legacyLanguage(q)===language))add(q.query,{category:'legacy_local',language,lane:'local_supplement',legacy_id:q.id});
 }
 return out;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const taxonomy=JSON.parse(fs.readFileSync(root+'/config/issue-taxonomy.json','utf8'));
 const old=JSON.parse(fs.readFileSync(root+'/config/queries.json','utf8'));
 const legacy=old.filter(q=>q.category===undefined||q.category==='legacy_local'||q.legacy_id).map(q=>({...q,id:q.legacy_id??q.id}));
 const result=buildQueries(taxonomy,legacy);fs.writeFileSync(root+'/config/queries.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify({queries:result.length,categories:taxonomy.categories.length,language_order:taxonomy.language_order,note:'Search bank only; no network requests'}));
}
