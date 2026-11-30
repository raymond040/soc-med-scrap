#!/usr/bin/env node
// XHS profile for the generic run lifecycle. Behaviour matches platforms/xhs/scripts/lean-hourly.mjs
// (lean-hourly-1); the XHS regression suite in tests/lean-hourly.mjs runs against this wrapper.
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {count} from '../src/core.mjs';
import {parsePublicationLabel} from '../src/capture-fields.mjs';
import {createLifecycle,runCli} from './run-lifecycle.mjs';
const PROJECT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
export const QUERIES=['Shopee','Shopee Malaysia','Shopee MY','Shopee scam','Shopee refund','Shopee seller','Shopee delivery','Shopee customer service','Shopee complaint','Shopeepay','SPX','SPX express','Shopeekpdn','Shopee escalation','Shopeemalaysia TTPM','ttpm'];
function observation({card,raw,query,url,text}){
 const offset=Number.isFinite(raw.publication_browser_offset_minutes)&&Math.abs(raw.publication_browser_offset_minutes)<=840?raw.publication_browser_offset_minutes:null;
 const label=String(card.published_label??'').trim(),pub=parsePublicationLabel(label,raw.observed_at,{offsetMinutes:offset,inferMissingYear:true});
 return {url,text,query,observed_at:raw.observed_at,likes:count(card.likes??card.likes_label),likes_label:String(card.likes_label??''),comments:null,published_label:label,published_at:pub.published_at,publication_precision:pub.publication_precision,publication_basis:pub.publication_basis,publication_browser_offset_minutes:offset,capture_scope:'first_batch_card_title_only',source:'rednote_browser_first_batch',evidence_ref:'Visible card title only; no body, image or comments reviewed'};
}
const lc=createLifecycle({
 version:'lean-hourly-1',platform:'xhs',project:PROJECT,root:path.resolve(PROJECT,'../xhs-live'),
 queries:QUERIES,maxCards:12,linkBase:'https://www.rednote.com',observation,
 testFiles:['run.mjs','run-delta.mjs','lean-hourly.mjs','reconcile.mjs','pilot-health.mjs','browser-safety.mjs','start-jitter.mjs'],
 caveat:'Bounded default-ranked title-only discovery; not full-platform coverage or verified incidents.'
});
export const VERSION=lc.VERSION;
export const {releaseHash,preflight,begin,normalizeCapture,checkpoint,translationPlan,safeRecord,finalize}=lc;
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))runCli(lc);
