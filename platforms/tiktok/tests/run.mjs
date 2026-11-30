// TikTok browser-lane tests (synthetic page mirroring TikTok's data-e2e search cards; not live TikTok).
import assert from 'node:assert/strict';
import {runBrowserLaneSuite,h} from '../../../packages/core/tests/helpers/browser-lane-suite.mjs';
import {lane} from '../scripts/browser-lane.mjs';
// Mirrors the live layout seen 2026-11-30: search_video-item wraps only the thumbnail link; the caption,
// author and date sit in a sibling search-card-desc block. The Videos tab shows views, not likes.
function card(it,{seed=true}={}){
 return h('div',{class:'col'},
  h('div',seed?{'data-e2e':'search_video-item'}:{},h('a',{href:'https://www.tiktok.com/@'+it.handle+'/video/'+it.id},h('strong',{'data-e2e':'video-views'},'12.3K'))),
  h('div',{'data-e2e':'search-card-desc'},
   h('div',{'data-e2e':'search-card-video-caption'},h('span',{},it.text)),
   h('div',{},h('a',{href:'/@'+it.handle,'data-e2e':'search-card-user-link'},h('p',{},it.handle)),h('div',{},'3d ago'))));
}
function page(items,{hide=[],duplicate=null,noSeed=false}={}){
 const cards=items.map((it,i)=>{const c=card(it,{seed:!noSeed});if(hide.includes(i))c.hidden=true;return c;});
 if(duplicate!=null)cards.push(card(items[duplicate],{seed:!noSeed}));
 return h('main',{},h('div',{},...cards));
}
await runBrowserLaneSuite({platform:'tiktok',brand:'TIKTOK PULSE',lane,page,expectMode:'link_climb',
 identity:{makeId:i=>String(7442000000000000000n+BigInt(i)),
  same:[['https://www.tiktok.com/@shopee_my/video/7442000000000000001','https://m.tiktok.com/@renamed.user/video/7442000000000000001?is_from_webapp=1&lang=en']],
  invalid:['https://vm.tiktok.com/ZSabc123/','https://www.tiktok.com/@shopee_my','https://www.tiktok.com/search?q=shopee','https://www.tiktok.com/@a/video/abc','https://tiktok.evil.com/@a/video/7442000000000000001']},
 expectCard:(c,it)=>{assert.equal(c.text,it.text);assert.equal(c.likes_label,'','Videos tab shows views, never likes');assert.equal(c.published_label,'3d ago');assert.equal(c.href,'/@'+it.handle+'/video/'+it.id);assert.ok(!c.text.includes('12.3K'),'views are not likes or text');},
 expectPublication:p=>{assert.equal(p.published_label,'3d ago');}
});
