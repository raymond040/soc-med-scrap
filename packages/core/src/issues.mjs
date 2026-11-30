import {timestamp,norm} from './core.mjs';
const states=['investigating','fix_in_progress','monitoring','verified','closed'];
export function saveIssue(state,patch,now){
 if(!patch||typeof patch!=='object'||!/^[-a-zA-Z0-9_]{3,80}$/.test(patch.id??''))throw Error('Issue requires a stable 3–80 character slug id');
 const fields=new Set(['id','topic','problem_statement','owner','root_cause_hypothesis','confirmed_root_cause','containment','permanent_fix','fix_deployed_at','due_at','status','post_ids','evidence_refs','followups']);
 if(Object.keys(patch).some(k=>!fields.has(k)))throw Error('Unsupported issue field');
 state.issues??={};const existing=state.issues[patch.id];
 const issue={...existing,...patch,updated_at:now,created_at:existing?.created_at??now};
 if(!norm(issue.owner)||!norm(issue.problem_statement)||!norm(issue.topic)||!states.includes(issue.status))throw Error('Issue requires owner, topic, problem_statement, and valid status');
 if(issue.due_at&&!timestamp(issue.due_at))throw Error('Issue due_at must be exact ISO timestamp');
 if(issue.fix_deployed_at&&!timestamp(issue.fix_deployed_at))throw Error('fix_deployed_at must be exact ISO timestamp');
 if(!Array.isArray(issue.post_ids)||issue.post_ids.some(id=>!state.posts[id]))throw Error('Issue post_ids must refer to known posts');
 if(!Array.isArray(issue.evidence_refs)||issue.evidence_refs.some(x=>typeof x!=='string'))throw Error('Issue evidence_refs must be an array of evidence references');
 if(['monitoring','verified','closed'].includes(issue.status)&&(!norm(issue.permanent_fix)||!norm(issue.confirmed_root_cause)||!issue.fix_deployed_at))throw Error('Monitoring/closure requires confirmed root cause, permanent fix, and deployment time');
 if(issue.fix_deployed_at&&Date.parse(issue.fix_deployed_at)>Date.parse(now))throw Error('Fix deployment cannot be in the future');
 issue.followups??=[];
 if(!Array.isArray(issue.followups)||issue.followups.some(f=>!timestamp(f.at)||typeof f.evidence_ref!=='string'||!norm(f.evidence_ref)||!norm(f.result)))throw Error('Followups require exact at, result and evidence_ref');
 if(issue.followups.some(f=>Date.parse(f.at)>Date.parse(now)||(issue.fix_deployed_at&&Date.parse(f.at)<Date.parse(issue.fix_deployed_at))))throw Error('Outcome checks must occur after deployment and no later than now');
 if(['verified','closed'].includes(issue.status)&&(!issue.followups.length||!issue.evidence_refs.length))throw Error('Verification/closure requires documented outcome checks and evidence');
 issue.review_4w_at=issue.fix_deployed_at?new Date(Date.parse(issue.fix_deployed_at)+28*86400000).toISOString():null;
 issue.review_8w_at=issue.fix_deployed_at?new Date(Date.parse(issue.fix_deployed_at)+56*86400000).toISOString():null;
 state.issues[issue.id]=issue;state.audit.push({at:now,action:'issue_update',id:issue.id,status:issue.status,owner:issue.owner});return issue;
}
