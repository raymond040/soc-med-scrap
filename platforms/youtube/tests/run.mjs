// YouTube browser-lane tests (synthetic page mirroring ytd-video-renderer search results; not live YouTube).
import assert from 'node:assert/strict';
import {runBrowserLaneSuite,h} from '../../../packages/core/tests/helpers/browser-lane-suite.mjs';
import {lane} from '../scripts/browser-lane.mjs';
function card(it,{seed=true}={}){
 return h(seed?'ytd-video-renderer':'div',{},
  h('a',{id:'thumbnail',href:'/watch?v='+it.id+'&pp=ygUMc2hvcGVl'},h('span',{},'12:01')),
  h('div',{id:'meta'},h('h3',{},h('a',{id:'video-title',href:'/watch?v='+it.id},it.text)),
   h('div',{id:'metadata-line'},h('span',{},'1.2K views'),h('span',{},'3 days ago'))),
  h('div',{},h('a',{href:'/@'+it.handle},it.handle)),
  h('yt-formatted-string',{class:'metadata-snippet-text'},'Description snippet '+it.id));
}
function page(items,{hide=[],duplicate=null,noSeed=false}={}){
 const cards=items.map((it,i)=>{const c=card(it,{seed:!noSeed});if(hide.includes(i))c.hidden=true;return c;});
 if(duplicate!=null)cards.push(card(items[duplicate],{seed:!noSeed}));
 return h('main',{},h('div',{id:'contents'},...cards));
}
const ids='dQw4w9WgXcQ abcdefghij0 abcdefghij1 abcdefghij2 abcdefghij3 abcdefghij4 abcdefghij5 abcdefghij6 abcdefghij7 abcdefghij8 abcdefghij9 Abcdefghij0 Abcdefghij1 Abcdefghij2 Abcdefghij3 Abcdefghij4 Abcdefghij5 Abcdefghij6 Abcdefghij7 Abcdefghij8'.split(' ');
await runBrowserLaneSuite({platform:'youtube',brand:'YOUTUBE PULSE',lane,page,
 identity:{makeId:i=>i<20?ids[i]:('Zz'+String(i).padStart(9,'0')),
  same:[['https://www.youtube.com/watch?v=dQw4w9WgXcQ','https://youtu.be/dQw4w9WgXcQ?t=30','https://m.youtube.com/watch?feature=share&v=dQw4w9WgXcQ','https://www.youtube.com/shorts/dQw4w9WgXcQ','https://www.youtube.com/live/dQw4w9WgXcQ']],
  invalid:['https://www.youtube.com/watch?v=short','https://www.youtube.com/@ShopeeMY','https://www.youtube.com/results?search_query=shopee','https://evil.com/watch?v=dQw4w9WgXcQ']},
 expectCard:(c,it)=>{assert.equal(c.text,it.text+'\nDescription snippet '+it.id);assert.equal(c.likes_label,'');assert.equal(c.published_label,'3 days ago');assert.equal(c.href,'/watch?v='+it.id);},
 expectPublication:p=>{assert.equal(p.publication_precision,'estimated_day');assert.equal(p.likes,null);}
});
