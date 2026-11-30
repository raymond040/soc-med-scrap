// This function is injected only after the user clicks the popup button.
// No network, cookie, hidden application state, automatic scrolling, or clicking.
function pulseCapture(mode){
 const host=location.hostname;
 if(!['www.xiaohongshu.com','xiaohongshu.com','www.rednote.com','rednote.com'].includes(host))throw Error('Open an allowed XHS/RedNote page first');
 const visible=el=>{const r=el.getBoundingClientRect();const style=getComputedStyle(el);return r.width>0&&r.height>0&&r.bottom>0&&r.right>0&&r.top<innerHeight&&r.left<innerWidth&&style.visibility!=='hidden'&&style.display!=='none';};
 // Conservative only: auth/challenge overlays must be resolved by a human, never bypassed.
 const dialogs=[...document.querySelectorAll('[role="dialog"],.login-container,.captcha-container')].filter(visible);
 if(dialogs.some(x=>/登录|登入|验证|驗證|captcha|sign in|log in|verification/i.test(x.innerText)))throw Error('Visible login/verification dialog; complete it manually if permitted');
 const noteURL=raw=>{try{const u=new URL(raw,location.href);if(!['www.xiaohongshu.com','xiaohongshu.com','www.rednote.com','rednote.com'].includes(u.hostname))return null;const m=u.pathname.match(/^\/(?:(?:en|zh)\/)?(?:explore|search_result|discovery\/item)\/([a-f0-9]{24})(?:\/|$)/i);return m?'https://www.xiaohongshu.com/explore/'+m[1].toLowerCase():null;}catch{return null;}};
 const observed_at=new Date().toISOString();const records=[];
 if(mode==='selection'){
  const text=String(getSelection()).trim();const url=noteURL(location.href);
  if(!url||!text)throw Error('Open one note and select the relevant visible text before capture');
  records.push({url,text,observed_at,source:'browser_assisted',capture_scope:'user_selected_text_only'});
 }else{
  const seen=new Set();
  for(const anchor of document.querySelectorAll('a[href]')){
   const url=noteURL(anchor.href);if(!url||seen.has(url)||!visible(anchor))continue;
   // Experimental DOM adapter. Fail to selected-text mode if current XHS markup differs.
   const card=anchor.closest('section.note-item,div.note-item,article,[data-testid="note-card"]');
   if(!card||!visible(card))continue;
   const title=card.querySelector('.title')?.innerText?.trim();
   const text=title||(card.innerText??'').trim();if(!text)continue;
   const likes_label=card.querySelector('.like-wrapper .count')?.innerText?.trim()??null;
   const published_label=card.querySelector('.time')?.innerText?.trim()??null;
   seen.add(url);records.push({url,text,observed_at,source:host.includes('rednote')?'rednote_browser_assisted':'browser_assisted',likes:likes_label,likes_label,published_label,publication_browser_offset_minutes:-new Date().getTimezoneOffset(),published_at:/^\d{4}-\d{2}-\d{2}$/.test(published_label??'')?published_label:null,publication_precision:'visible_label_not_exact_timestamp',publication_basis:'visible_card_label',capture_scope:title?'visible_card_title_only':'visible_card_partial'});
  }
 }
 if(!records.length)throw Error('No readable visible note cards. No successful sweep recorded; use selected-text mode or update selectors after live inspection.');
 return {records:records.slice(0,100),captured_at:observed_at,truncated:records.length>100,notice:'Visible text only; images/comments may be missing. No claim of platform completeness.'};
}
