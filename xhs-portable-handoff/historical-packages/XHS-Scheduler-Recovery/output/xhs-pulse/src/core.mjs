import {createHash} from 'node:crypto';
export const hash=s=>createHash('sha256').update(s).digest('hex');
export const norm=s=>String(s??'').normalize('NFKC').replace(/[\u200B-\u200D\uFEFF]/g,'').replace(/\s+/g,' ').trim();
export const ranks={P0:0,P1:1,P2:2,P3:3};
export const priority=(a,b)=>ranks[a]<=ranks[b]?a:b;
const hosts=new Set(['xiaohongshu.com','www.xiaohongshu.com','rednote.com','www.rednote.com','xhslink.com','www.xhslink.com']);
export function canonical(raw){
 const u=new URL(String(raw));
 if(!['https:','http:'].includes(u.protocol)||!hosts.has(u.hostname)||u.username||u.password||u.port) throw Error('Not an allowed XHS note URL');
 const m=u.pathname.match(/^\/(?:(?:en|zh)\/)?(?:explore|search_result|discovery\/item)\/([a-f0-9]{24})(?:\/|$)/i);
 if(m) return {id:'xhs:'+m[1].toLowerCase(),url:'https://www.xiaohongshu.com/explore/'+m[1].toLowerCase(),identity_quality:'note_id'};
 if(u.hostname.endsWith('xhslink.com')&&/^\/[A-Za-z0-9/_-]+$/.test(u.pathname)) return {id:'short:'+hash(u.hostname+u.pathname).slice(0,24),url:'https://xhslink.com'+u.pathname,identity_quality:'unresolved_short_link'};
 throw Error('URL is not a supported note permalink; resolve it manually first');
}
export function count(v){
 if(v===null||v===undefined||v==='') return null;
 if(typeof v==='number') return Number.isFinite(v)&&v>=0?Math.floor(v):null;
 let s=norm(v).toLowerCase().replace(/,/g,'').replace(/\+$/,'');
 const m=s.match(/^(\d+(?:\.\d+)?)\s*([kw万千]?)$/);
 return m?Math.floor(Number(m[1])*({'k':1000,'w':10000,'万':10000,'千':1000}[m[2]]??1)):null;
}
export function timestamp(v){
 if(!v||typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(v))return null;
 const day=v.slice(0,10);const utcday=new Date(day+'T00:00:00Z');if(!Number.isFinite(utcday.getTime())||utcday.toISOString().slice(0,10)!==day)return null;
 const clock=v.slice(11,19).split(':').map(Number);if(clock[0]>23||clock[1]>59||clock[2]>59)return null;
 const off=v.match(/([+-])(\d{2}):(\d{2})$/);if(off&&(Number(off[2])>23||Number(off[3])>59))return null;
 const t=Date.parse(v); return Number.isFinite(t)?new Date(t).toISOString():null;
}
export function redact(s){return String(s??'').replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,'[email]').replace(/(?<![\w])\+?\d[\d ()-]{8,}\d/g,'[number]');}
export function normalizeRecord(raw,now){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Record must be an object');
 const id=canonical(raw.url??raw['Post Link']);
 const text=String(raw.text??raw['Post Content (Ori)']??'').trim();
 const translation=String(raw.translation??raw['Post Content (Eng Translation)']??'').trim();
 const ocr=String(raw.ocr_text??'').trim();
 if((text+translation+ocr).length>80000)throw Error('Record text exceeds 80,000 characters');
 if(!text&&!translation&&!ocr)throw Error('No readable text; retain screenshot and request OCR/manual review');
 const published=raw.published_at??raw['Post Datetime']??null;
 const observed=timestamp(raw.observed_at);
 if(observed&&Date.parse(observed)>Date.parse(now)+300000)throw Error('Observation timestamp is in the future');
 return {...id,text,translation,ocr_text:ocr,published_at:published,published_at_exact:timestamp(published),
  publication_browser_offset_minutes:Number.isFinite(raw.publication_browser_offset_minutes)?raw.publication_browser_offset_minutes:null,
  published_label:norm(raw.published_label??'').slice(0,100),publication_precision:norm(raw.publication_precision??'').slice(0,100),publication_basis:norm(raw.publication_basis??'').slice(0,150),likes_label:norm(raw.likes_label??'').slice(0,40),
  observed_at:observed??now,observation_basis:observed?'collector_timestamp':'import_timestamp_not_historical_detection',
  likes:count(raw.likes??raw['Post # of Likes']),comments:count(raw.comments??raw['Post # of Comments']),
  shares:count(raw.shares),source:norm(raw.source??'manual_import').slice(0,100),source_ref:norm(raw.source_ref??'').slice(0,200),
  query:norm(raw.query??'').slice(0,300),market_hint:['MY','SG','other'].includes(raw.market_hint)?raw.market_hint:null,
  capture_scope:raw.capture_scope??'supplied_text_only', evidence_ref:String(raw.evidence_ref??'').slice(0,500),
  legacy_l1:norm(raw.legacy_l1??raw['Post L1 Topic']??''),legacy_l2:norm(raw.legacy_l2??raw['Post L2 Topic']??''),legacy_action:norm(raw.legacy_action??raw.Action??'')};
}
const patterns={
 brand: /shopee|shoppe|shope|虾皮|蝦皮|spx|collectco|橙色软件|橙色軟件|橙色平台/i,
 complaint:/complain|refund|rejected|refus|unfair|lost|wrong item|not receiv|not deliver|cancel|scam|fraud|rude|disappoint|frustrat|unresolved|not resolved|never resolved|no response|delayed|delay|投诉|投訴|退款|退货|退貨|拒绝|拒絕|丢|丟|不见|不見|被骗|被騙|欺诈|欺詐|不处理|不處理|生气|生氣|失望|扣款|封号|封號|不合理|投诉|aduan|ditolak|hilang|tak sampai|belum sampai|penipu|lambat|kecewa|batal|wang/i,
 safety:/fire hazard|caught fire|data breach|leaked.{0,20}(?:data|address)|doxx|(?:was|were|got|seriously|physically)\s+injured|(?:injur(?:ed|ies)|death|died).{0,35}(?:hospital|ambulance|police)|烧伤|燒傷|受伤送医|受傷送醫|起火|泄露.{0,12}(?:资料|地址|数据)|洩露.{0,12}(?:資料|地址|數據)|cedera parah|kebocoran data/i,
 legal:/\bttpm\b|\bkpdn(?:kk|hep)?\b|tribunal|\bcourt\b|\bsaman\b|laporan polis|police report|\bbnm\b|\bjpdp\b|律师|律師|法庭|起诉|起訴|报警|報警|消费者权益|消費者權益/i,
 leadership:/forrest li|chris feng|ye gang|tony hou|wang yanjun|david chen|ian ho|林全武|李小冬/i,
 fraud:/scam|fraud|penipu|被骗|被騙|诈骗|詐騙|欺诈|欺詐|counterfeit|假货|假貨|account hacked|盗号|盜號/i,
 return_refund:/refund|return|退款|退货|退貨|退回|bayaran balik|pemulangan/i,
 logistics:/parcel|delivery|logistic|spx|collectco|awb|pickup|courier|包裹|物流|快递|快遞|送货|送貨|取件|pakej|penghantaran|barang hilang/i,
 service:/customer service|\bcs\b|rude|客服|hung up|hang up|layanan|khidmat pelanggan/i,
 seller:/seller|commission|handling fee|卖家|賣家|佣金|扣费|扣費|penjual|komisen/i,
 promo:/affiliate|promo code|discount|voucher|优惠|優惠|折扣|好物分享|种草|種草|带货|帶貨|baucar|diskaun/i,
 my:/malaysia|shopee\s*my\b|shopeemalaysia|🇲🇾|马来西亚|馬來西亞|\brm\s*\d|\bttpm\b|\bkpdn|lazada\.com\.my|semenyih/i,
 sg:/singapore|新加坡|🇸🇬|\bsgd\b/i
};
export function analyze(r,policy,previous=null){
 const t=[r.text,r.translation,r.ocr_text].join('\n'); const hit={}; const evidence=[];
 for(const [name,re] of Object.entries(patterns)){const m=t.match(re); hit[name]=!!m;if(m)evidence.push({signal:name,quote:m[0]});}
 const brand=hit.brand||patterns.brand.test(r.query);
 const market=r.market_hint??(hit.my&&hit.sg?'unknown':hit.my?'MY':hit.sg?'SG':'unknown');
 const complaint=brand&&(hit.complaint||hit.legal||hit.safety);
 let p='P3';const reasons=[];
 if(complaint){p='P2';reasons.push('Complaint/risk language with brand context; allegation requires validation');}
 if(brand&&hit.safety){p='P0';reasons.push('Potential safety/privacy incident: immediate human assessment, not confirmed fact');}
 if(brand&&(hit.legal||hit.leadership)){p=priority(p,'P1');reasons.push('Legal/regulator/leadership reference; manual context check required');}
 const viral=(r.likes??0)>=policy.viral.likes||(r.comments??0)>=policy.viral.comments;
 if(complaint&&viral){p=priority(p,'P1');reasons.push('Observed engagement above pilot absolute threshold');}
 let growth=null;
 if(previous){
  const hours=(Date.parse(r.observed_at)-Date.parse(previous.observed_at))/3600000;
  if(hours>=1/60&&hours<=48&&r.likes!==null&&previous.likes!==null){
   growth=(r.likes-previous.likes)/hours;
   if(complaint&&growth>=policy.viral.growth_per_hour){p=priority(p,'P1');reasons.push('Likes growth above pilot hourly threshold');}
  }
 }
 let topic='other';
 for(const x of ['seller','service','logistics','return_refund','fraud','legal','safety'])if(hit[x])topic=x;
 // Risk/legal is routed in addition to, not instead of, operational handling.
 const operational=hit.return_refund?'return_refund':hit.logistics?'logistics':hit.fraud?'fraud':hit.service?'service':hit.seller?'seller':'other';
 const quality=[];
 if(!r.published_at_exact)quality.push('publication_timestamp_not_exact');
 if(r.observation_basis!=='collector_timestamp')quality.push('historical_detection_time_unknown');
 if(r.capture_scope!=='full_post')quality.push('partial_capture_images_comments_may_be_missing');
 if(market==='unknown')quality.push('market_needs_review');
 if(market!=='MY'&&market!=='unknown')quality.push('out_of_MY_scope_confirm_market_handoff');
 if(!brand)quality.push('brand_context_needs_review');
 if(r.likes===null||r.comments===null)quality.push('engagement_incomplete');
 if(r.identity_quality!=='note_id')quality.push('short_link_identity_unresolved');
 const textnorm=norm(t).toLowerCase();
 return {method:'explainable_rules_not_validated_AI',policy_version:policy.version,priority:p,topic,operational_topic:operational,
  sentiment:complaint?'negative_or_risk_signal':hit.promo?'promotional_or_mixed':'undetermined',
  disposition:!brand?'context_review':!complaint&&hit.promo?'promotional_review':complaint?'risk_review':'general_review',
  market,reasons,evidence,quality,likes_growth_per_hour:growth,viral_signal:viral,
  suggested_owner:policy.owners[topic]??policy.owners.other,secondary_owner:policy.owners[operational],
  allegation_excerpt:redact(norm(r.text||r.ocr_text||r.translation)).slice(0,550),
  next_action:hit.safety?'Duty lead to validate potential harm/privacy exposure; preserve evidence; coordinate PR/Security.':hit.legal?'Validate legal/regulatory context with CS and Legal; verify refund and communication separately; preserve evidence.':complaint?'CS to validate market and case match; assign functional owner; agree containment and root-cause investigation.':'Human review; retain for quality sampling. Do not auto-delete or contact the author.',
  content_fingerprint:hash(textnorm),requires_human_review:true};
}
export function emptyState(){return {schema:1,posts:{},issues:{},alerts:{},coverage:[],ingestions:[],audit:[]};}
export function ingest(state,records,policy,{now=new Date().toISOString(),mode='live'}={}){
 if(!['live','backfill'].includes(mode))throw Error('Mode must be live or backfill');
 if(!Array.isArray(records)||records.length>policy.max_records)throw Error('Invalid record list or record limit exceeded');
 // Validate the entire batch before changing state. One bad row means no partial ingestion.
 const clean=records.map(x=>normalizeRecord(x,now));
 const run={at:now,mode,input:clean.length,created:0,updated:0,duplicates:0,queued:0};
 for(const r of clean){
  const old=state.posts[r.id]; const previous=old?.observations?.at(-1);
  // Older exports must not overwrite fresher observed content/metrics.
  if(old&&Date.parse(r.observed_at)<Date.parse(old.latest.observed_at)){run.duplicates++;continue;}
  const oldFingerprint=old?.analysis.content_fingerprint,oldPriority=old?.analysis.priority;
  const a=analyze(r,policy,previous);
  if(old){
   const same=old.analysis.content_fingerprint===a.content_fingerprint&&old.latest.likes===r.likes&&old.latest.comments===r.comments&&old.latest.published_at===r.published_at&&old.latest.published_label===r.published_label&&old.latest.publication_precision===r.publication_precision&&old.latest.publication_basis===r.publication_basis&&old.analysis.priority===a.priority&&old.analysis.policy_version===a.policy_version;
   if(same){run.duplicates++;old.last_seen=r.observed_at;if(r.observed_at!==old.latest.observed_at){old.observations.push({observed_at:r.observed_at,likes:r.likes,comments:r.comments});old.observations=old.observations.slice(-168);old.latest.observed_at=r.observed_at;}continue;}
   if(old.mode==='backfill'&&mode==='live'){old.mode='live';old.workflow.due_at=new Date(Date.parse(now)+policy.sla_minutes[a.priority]*60000).toISOString();}
   old.latest=r;old.analysis=a;old.last_seen=r.observed_at;
   old.observations.push({observed_at:r.observed_at,likes:r.likes,comments:r.comments});old.observations=old.observations.slice(-168);
   old.revisions=(old.revisions??[]).concat([{at:now,fingerprint:a.content_fingerprint}]).slice(-30);run.updated++;
  }else{
   state.posts[r.id]={id:r.id,first_seen:r.observed_at,last_seen:r.observed_at,imported_at:now,mode,latest:r,analysis:a,
    observations:[{observed_at:r.observed_at,likes:r.likes,comments:r.comments}],revisions:[],
    workflow:{status:'new',owner:null,case_ref:null,acknowledged_at:null,due_at:mode==='backfill'?null:new Date(Date.parse(r.observed_at)+policy.sla_minutes[a.priority]*60000).toISOString(),closure_evidence:null}};run.created++;
  }
  const post=state.posts[r.id];
  if(mode==='live'&&post.workflow.status!=='closed'){const due=new Date(Date.parse(r.observed_at)+policy.sla_minutes[a.priority]*60000).toISOString();if(!post.workflow.due_at||due<post.workflow.due_at)post.workflow.due_at=due;}
  if(post.mode==='backfill'&&mode==='live'){post.mode='live';post.workflow.due_at=new Date(Date.parse(now)+policy.sla_minutes[a.priority]*60000).toISOString();}
  if(mode==='live'&&['P0','P1'].includes(a.priority)){
   // Closed issues reopen only for new risk content or an increased risk level, never just a metric refresh.
   if(post.workflow.status==='closed'&&old&&a.content_fingerprint===oldFingerprint&&ranks[a.priority]>=ranks[oldPriority])continue;
   const key=hash(r.id+':'+a.priority+':'+a.content_fingerprint).slice(0,24);
   if(!state.alerts[key]){
    state.alerts[key]={id:key,post_id:r.id,priority:a.priority,created_at:now,status:'pending_review',reason:a.reasons,url:r.url,summary:a.allegation_excerpt,delivery:'not_sent'};run.queued++;
   }
   if(post.workflow.status==='closed'){post.workflow.status='reopened';post.workflow.closure_evidence=null;}
  }
 }
 state.ingestions.push(run);state.ingestions=state.ingestions.slice(-1000);return run;
}
export function coverage(state,entry){
 if(!entry||!timestamp(entry.at)||!norm(entry.query)||!norm(entry.operator)||!norm(entry.account_label))throw Error('Coverage requires exact at, query, operator, account_label');
 if(!['completed','blocked','partial','failed'].includes(entry.status))throw Error('Invalid coverage status');
 if(!Number.isInteger(entry.visible_results)||entry.visible_results<0)throw Error('visible_results must be a nonnegative integer');
 if(entry.status==='completed'&&!entry.zero_results_confirmed&&entry.visible_results===0)throw Error('Zero-result sweep needs explicit zero_results_confirmed; otherwise log blocked/partial');
 const e={id:hash(JSON.stringify(entry)).slice(0,24),at:timestamp(entry.at),query:norm(entry.query),operator:norm(entry.operator),account_label:norm(entry.account_label),status:entry.status,visible_results:entry.visible_results,sort:norm(entry.sort??'unknown'),notes:norm(entry.notes??''),zero_results_confirmed:entry.zero_results_confirmed===true};
 if(!state.coverage.some(x=>x.id===e.id))state.coverage.push(e);return e;
}
export function updateWorkflow(state,id,patch,now){
 const p=state.posts[id];if(!p)throw Error('Unknown post');
 const allowed=new Set(['owner','status','case_ref','closure_evidence','note']);
 if(Object.keys(patch).some(k=>!allowed.has(k)))throw Error('Unsupported workflow field');
 const statuses=['new','acknowledged','investigating','mitigating','monitoring','closed','reopened'];
 if(patch.status&&!statuses.includes(patch.status))throw Error('Invalid workflow status');
 if(patch.status==='closed'&&(!norm(patch.closure_evidence)||!norm(patch.owner??p.workflow.owner)))throw Error('Closure requires an owner and closure_evidence; refund paid alone does not prove root-cause fix');
 if(patch.status==='acknowledged'&&!norm(patch.owner??p.workflow.owner))throw Error('Acknowledgment requires owner');
 if(patch.status==='acknowledged'&&!p.workflow.acknowledged_at)p.workflow.acknowledged_at=now;
 Object.assign(p.workflow,patch);
 state.audit.push({at:now,post_id:id,action:'workflow_update',patch});return p.workflow;
}
export function reportData(state,policy,now){
 const posts=Object.values(state.posts);const priorities={P0:0,P1:0,P2:0,P3:0};
 const themes={};const exact=posts.filter(p=>p.latest.published_at_exact&&p.latest.observation_basis==='collector_timestamp');
 for(const p of posts){priorities[p.analysis.priority]++;const k=p.analysis.operational_topic;(themes[k]??=[]).push(p);}
 const cutoff=Date.parse(now)-policy.emerging.window_hours*3600000;
 const weekly=posts.filter(p=>p.mode==='live'&&p.latest.observation_basis==='collector_timestamp'&&Date.parse(p.first_seen)>=Date.parse(now)-7*86400000);
 const lastLive=state.ingestions.filter(r=>r.mode==='live').at(-1)?.at??null;
 const lastSweep=state.coverage.at(-1)?.at??null;
 const topicSummary=Object.entries(themes).map(([topic,list])=>{
  const recent=list.filter(p=>p.mode!=='backfill'&&p.latest.observation_basis==='collector_timestamp'&&Date.parse(p.first_seen)>=cutoff);
  const known=Object.values(state.issues??{}).filter(i=>i.topic===topic&&i.status!=='closed').map(i=>i.id);
  return {topic,total_observed:list.length,recent_distinct_observed:recent.length,known_issue_refs:known,emerging_signal:!known.length&&recent.length>=policy.emerging.minimum_distinct_notes,classification:known.length?'known_topic_requires_case_link_validation':'candidate_cluster_not_proven_common_root_cause'};
 });
 return {generated_at:now,disclaimer:'Observed corpus only. Priorities are unvalidated rule suggestions, not confirmed incidents. No full-XHS recall estimate.',
  total:posts.length,priorities,live:posts.filter(p=>p.mode==='live').length,backfill:posts.filter(p=>p.mode==='backfill').length,
  pending_alerts:Object.values(state.alerts).filter(a=>a.status==='pending_review').length,
  unassigned:posts.filter(p=>!p.workflow.owner).length,
  overdue:posts.filter(p=>p.mode==='live'&&p.workflow.due_at&&Date.parse(p.workflow.due_at)<Date.parse(now)&&!['closed','monitoring'].includes(p.workflow.status)).length,
  exact_timestamp_latency_eligible:exact.length,
  coverage:{logged:state.coverage.length,completed:state.coverage.filter(c=>c.status==='completed').length,blocked_or_partial:state.coverage.filter(c=>c.status!=='completed').length,last_attempt:state.coverage.at(-1)?.at??null,denominator:'logged attempts only, not scheduled-query completion or platform recall'},
  source_health:{last_live_ingestion:lastLive,last_logged_sweep:lastSweep,ingestion_stale:lastLive?(Date.parse(now)-Date.parse(lastLive)>2*3600000):true,note:'Ingestion health is not discovery coverage. Stale threshold is a 2-hour pilot default.'},
  observed_last_7_days:weekly.length,weekly_topics:Object.fromEntries([...new Set(weekly.map(p=>p.analysis.operational_topic))].map(t=>[t,weekly.filter(p=>p.analysis.operational_topic===t).length])),
  issues:Object.values(state.issues??{}),themes:topicSummary,posts};
}
