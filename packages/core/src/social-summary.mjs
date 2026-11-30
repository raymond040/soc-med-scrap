import {handlingRecommendation,handlingLabels} from './handling.mjs';
import {englishText,publicationView,compactPublication} from './presentation.mjs';
import {escapeHTML as e} from './io.mjs';
import {timestamp,redact} from './core.mjs';
import {sourceLinks} from './source-links.mjs';
const day=iso=>new Date(Date.parse(iso)+8*3600000).toISOString().slice(0,10);
export function publicationDay(r){
 const raw=String(r.published_at??'');
 if(/^\d{4}-\d{2}-\d{2}$/.test(raw)){
  const t=Date.parse(raw+'T00:00:00Z');return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===raw?raw:null;
 }
 const exact=timestamp(r.published_at_exact)||timestamp(raw);return exact?day(exact):null;
}
// Only explicit recorded actions count; a suggested route or blank cell is not an action.
function actions(r){
 const a=String(r.legacy_action??'');
 const no=/no action (?:needed|required)/i.test(a);
 const c=/commented by CCS/i.test(a),s=/escalated to SME/i.test(a);
 return {no_action:no,ccs:c,sme:s,unknown:!no&&!c&&!s};
}
export function socialSummary(posts,generatedAt,_opts={}){
 const today=day(generatedAt),yesterday=day(new Date(Date.parse(generatedAt)-86400000).toISOString());
 const viral=posts.filter(p=>Number.isFinite(p.latest.likes)&&p.latest.likes>=20).sort((a,b)=>b.latest.likes-a.latest.likes);
 const dated=posts.filter(p=>publicationDay(p.latest));
 const recent=dated.filter(p=>[yesterday,today].includes(publicationDay(p.latest))).sort((a,b)=>publicationDay(b.latest).localeCompare(publicationDay(a.latest))||String(a.id).localeCompare(String(b.id)));
 const relative_recent=posts.filter(p=>!publicationDay(p.latest)&&[yesterday,today].includes(publicationView(p.latest).publication_estimate_day));
 const groups=new Map();
 for(const p of viral){const r=p.latest,l1=r.legacy_l1||p.analysis.operational_topic||'Unclassified',l2=r.legacy_l2||'Not captured / not classified',key=JSON.stringify([l1,l2]);if(!groups.has(key))groups.set(key,{l1,l2,total:0,no_action:0,ccs:0,sme:0,unknown:0,needs_handling:0,no_cs_handling:0,review_needed:0});const g=groups.get(key);g.total++;g[handlingRecommendation(p).decision]++;for(const [k,v]of Object.entries(actions(r)))if(v)g[k]++;}
 const topics=[...groups.values()].sort((a,b)=>a.l1.localeCompare(b.l1)||b.total-a.total);
 return {timezone:'Asia/Singapore (UTC+08:00; same offset as MYT)',today,yesterday,corpus:posts.length,likes_known:posts.filter(p=>Number.isFinite(p.latest.likes)).length,likes_unknown:posts.filter(p=>!Number.isFinite(p.latest.likes)).length,publication_dates_known:dated.length,publication_dates_unknown:posts.length-dated.length,viral_count:viral.length,new_count:recent.length,topics,recent,relative_recent,viral,actions};
}
export function renderSocialSummary(s,{corpusNoun='XHS posts'}={}){
 const head='<th>No action needed<br><small>explicitly recorded</small></th><th>Commented by CCS</th><th>Escalated to SME</th><th>Action unrecorded / unrecognised</th>';
 const totals=new Map();for(const g of s.topics)totals.set(g.l1,(totals.get(g.l1)||0)+g.total);
 const viral=s.topics.map(g=>`<tr><td>${e(g.l1)} <small>(${totals.get(g.l1)} posts)</small></td><td>${e(g.l2)}</td><td>${g.total}</td><td>${g.needs_handling}</td><td>${g.no_cs_handling}</td><td>${g.review_needed}</td><td>${g.no_action}</td><td>${g.ccs}</td><td>${g.sme}</td><td>${g.unknown}</td></tr>`).join('');
 const recent=[...s.recent,...s.relative_recent].map(p=>{const r=p.latest,a=actions(r),link=sourceLinks(r).search,pub=publicationView(r);return `<tr><td><span title="${e(compactPublication(r).tooltip)}">${e(compactPublication(r).text)}</span></td><td>${e(redact(englishText(p)||'Translation pending'))}</td><td>${e(redact(r.text))}</td><td>${r.likes??'Unknown'}</td><td><a href="${e(link)}" target="_blank" rel="noopener noreferrer">Find post ↗</a><br><small>Search fallback</small></td><td>${e(r.legacy_l1||p.analysis.operational_topic)}</td><td>${e(r.legacy_l2||'Not captured / not classified')}</td><td title="${e(handlingRecommendation(p).reason)}">${e(handlingLabels[handlingRecommendation(p).decision])}</td><td>${a.no_action?'Yes':'—'}</td><td>${a.ccs?'Yes':'—'}</td><td>${a.sme?'Yes':'—'}</td><td>${a.unknown?'Unrecorded / unrecognised':'Recorded'}</td></tr>`;}).join('');
 return `<section id="social-listening-summary"><h2>Social listening summary</h2><p class="small">Based on ${s.corpus} distinct captured notes, not all ${e(corpusNoun)}. Calendar: ${e(s.timezone)}. ≈ estimated. Whole-corpus summary; review-queue filters below do not change these totals.</p><h3>1) Cumulative engagement watchlist (≥20 likes; not new hourly alerts) — ${s.likes_known?s.viral_count+' qualifying captured posts':'Not assessable: like counts not captured'}</h3><p class="small">“Viral” follows the supplied ≥20-like threshold; it is not a validated risk measure. Likes available: ${s.likes_known}/${s.corpus}; unknown: ${s.likes_unknown}. ${s.likes_unknown?'The qualifying count is incomplete because some like counts were not captured.':''} Topic labels use source L1/L2 where available; otherwise L1 is a rule suggestion and L2 is unclassified.</p><div class="table-scroll"><table><thead><tr><th>L1 Topic</th><th>L2 Topic</th><th>Total posts</th><th>Suggested: needs handling</th><th>Suggested: no CS handling</th><th>Suggested: review</th>${head}</tr></thead><tbody>${viral||'<tr><td colspan="10">No qualifying rows can be shown from the available like counts. Unknown likes are not treated as zero.</td></tr>'}</tbody></table></div><h3>2) Publication window — not newly discovered this hour (yesterday ${s.yesterday} &amp; today ${s.today}) — ${s.publication_dates_known?s.new_count+' date-confirmed + '+s.relative_recent.length+' estimated captured posts':'Not assessable: publication dates not captured'}</h3><p class="small">Publication dates available: ${s.publication_dates_known}/${s.corpus}; unknown: ${s.publication_dates_unknown}. ${s.publication_dates_unknown?'This is not a complete new-post count.':''} ${s.relative_recent.length} additional posts have calculated or assumed dates in this window; these estimates are shown separately from date-confirmed counts. No action / CCS comments / SME escalation are counted only when explicitly recorded; blanks do not mean no action was needed. Suggested handling is separate from recorded actions. Multiple recorded actions may overlap.</p><div class="table-scroll"><table><thead><tr><th>Publication date/time (MYT)</th><th>Post (Eng)</th><th>Post (Ori)</th><th>Likes</th><th>Post link</th><th>L1 Topic</th><th>L2 Topic</th><th>Suggested handling</th>${head}</tr></thead><tbody>${recent||'<tr><td colspan="12">No date-confirmed posts fall in this window in the captured data. Missing publication dates prevent a complete assessment.</td></tr>'}</tbody></table></div></section>`;
}
