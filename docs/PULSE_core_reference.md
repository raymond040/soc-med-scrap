# PULSE — Social Media Complaint Monitoring: Core Reference

Self-contained reference for the PULSE framework: what it does, the rules it follows, the platform logic, and how to run it. Built from the XHS (Xiaohongshu / RedNote) pilot and extended to Threads, X, TikTok and YouTube. Status as of 1 Dec 2026.

---

## 1. Purpose

Detect Shopee **Malaysia** customer complaints that surface on social media, early enough for CS to act. Every run: **scan → normalise / de-duplicate → triage → report → track**, producing a dashboard and tracker per platform plus one combined workbook and overall report.

It is a bounded discovery tool, not full-platform coverage. Allegations are unverified until a human checks them.

---

## 2. Principles (non-negotiable)

**Access and conduct**
- Read-only. Open a search page, read what is already visible, move on. No clicking results, scrolling, liking, following, posting, messaging or contacting authors.
- No stealth: no random clicks, mouse imitation, fingerprint spoofing, CAPTCHA solving, proxy or account rotation, hidden APIs, or credential extraction. Pacing exists to reduce load, not to disguise automation.
- One search at a time per platform, with a **fixed visible gap** between searches.
- On any login wall, CAPTCHA, "rate limited", "something went wrong" or suspicious-activity notice: **stop that platform for the run, record it as blocked, no retry.** A person checks the account before the next run.
- Use dedicated team accounts, never personal or official brand accounts. Platform terms restrict automated collection; get CS/Legal sign-off.

**Data integrity**
- Missing data stays **unknown**, never zero (likes, dates, market).
- **12 is a cap, not a quota.** Fewer than 12 posts after the page has settled is a complete capture, not a partial one.
- Partial means a genuine gap: a post with no readable text or link, or a page that did not finish loading.
- An empty result counts as "no results" only when the page explicitly says so; otherwise it is a failure.
- "New to the repository" is not "newly published". Re-seeing a post is not a development.
- Never overwrite fresher data with older data. One writer per master state. Never reset the master.
- Nothing is silently dropped: every filter records how many posts it removed and why.
- Triage is transparent rules, not a validated classifier. Thresholds are pilot defaults, not approved policy.

**Privacy**
- Store the post link and text needed for triage. Do not store author handles as fields, profiles, or unrelated page text. Phone numbers are redacted in captured text.
- The master data and reports are internal. Keep the code repository private.

---

## 3. Framework

```
 CAPTURE (browser, deterministic)        PROCESS (local, deterministic)                     OUTPUT
 ───────────────────────────────         ───────────────────────────────────                ──────
 search list = anchors × issues    →     canonical ID per post (platform:native-id)    →    per platform: dashboard (HTML),
 open search, settle 8 s                 de-duplicate across searches and runs              tracker (CSV), run summary, digest
 run read-only extractor (≤12)           new / materially changed / unchanged delta         combined workbook (XLSX)
 fixed gap, stop on block                must-match filter (Malaysia anchor)                overall report (HTML)
 save after every search                 rule triage → priority, topic, market, handling    running master per platform
 download one capture file               translation plan (non-English text)
```

**Design choices**
- **Shared engine, independent collectors.** Identity, de-dup, triage, reports and tracking are one engine. Each platform only supplies: how a link becomes an ID, how its search page is read, and its search URL. A fix to triage lands once for all platforms; one platform being blocked never stops another.
- **Capture and processing are separate.** The browser step produces a capture file; processing turns it into reports. No AI is needed for either; translation is the only step that still needs a person or a model.
- **Each run is a ledger.** Planned searches are fixed at the start; each search ends as complete, partial, failed, blocked or pending. Coverage always adds up to the plan.

---

## 4. Search design

Every search contains a **Malaysia anchor** so results are Malaysia-specific ("shopee" alone pulls in every country; "SPX" alone pulls in stock-market posts).

| Anchor | Used in combinations (core / sweep) | Note |
|---|---|---|
| `"Shopee Malaysia"` | yes | exact phrase |
| `@shopeemy` | yes | mentions/tags of the official MY account; on X the account is @ShopeeMY (seen live) |
| `@shopee_my` | yes | threads only; official Shopee Malaysia handle on Threads (seen tagged in captured posts) |
| `shopeemy` | no | one-word form used in hashtags and handles |
| `"Shopee MY"` | no |  |
| `#shopeemalaysia` | no |  |

**Search list = (each anchor alone) + (anchor × issue term).**
- Anchor alone, newest first: catches any recent post naming Shopee Malaysia, whatever the issue.
- Anchor × issue term: digs out complaints beyond the first 12 posts.
- X supports OR, so one X search covers every anchor × every term of a category.

| Run size | What it searches | Threads | X | TikTok | YouTube | Time | Use |
|---|---|---|---|---|---|---|---|
| hourly | each anchor alone, newest first (X: one OR search); Threads, X, TikTok only | 6 | 1 | 5 | 0 | ~3–4 min | every hour |
| core | anchors alone + 10 priority categories × first English and first Malay term × primary anchors | 66 | 15 | 45 | 45 | ~30–40 min | a few times a day |
| sweep | anchors alone + all 22 categories × first English and first Malay term × primary anchors | 138 | 27 | 93 | 93 | ~1–1.5 h | daily |
| exhaustive | anchors alone + all 22 categories × every English and Malay term × every anchor | 1,284 | 27 | 1,070 | 1,070 | 10–12 h | rarely (e.g. weekly overnight) |

Why hourly is anchors only: an hourly run only needs posts published since the last run, and an anchor searched alone, newest first, returns exactly those; triage assigns the issue afterwards. Issue terms only dig into older posts that earlier runs already caught. Limit: each search reads at most 12 posts, so if more than 12 new posts per anchor appear within an hour, the oldest are missed. A search that keeps returning a full 12 is the signal to run more often or add a core run. Threads largely ignores extra search words (narrow combinations still return 12 loosely matched posts), so deep combinations add little there.

Core categories: return_refund, delivery, logistics, scam, customer_service, wallet_coins, credit_bnpl, legal, safety, product_quality.

**Must-match filter (applied at processing):** a post is kept only if its text matches
`shopee\s*malaysia|shopee\s*my\b|@?shopee_?my\b|#?shopeemalaysia|shopee\.com\.my` (case-insensitive). Dropped posts are counted in each search's notes; the capture file keeps them.

**Generator (exact logic):**

```javascript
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

function buildQueries(platform,mode){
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
```

### Issue taxonomy (22 categories, shared with XHS)

| Category | English terms | Malay terms |
|---|---|---|
| Return / refund | return, refund, return refund, return rejected, refund rejected, refund not received, refund delayed, return parcel lost | pulangan, bayaran balik, pemulangan barang, refund ditolak, bayaran balik belum masuk |
| Logistics / tracking | logistics, tracking stuck, parcel lost, parcel missing, parcel damaged, duplicate tracking number | logistik, tracking tak bergerak, parcel hilang, barang hilang, bungkusan rosak |
| Delivery / courier | delivery, late delivery, not delivered, delivered but not received, fake delivery, courier rude | penghantaran, penghantaran lambat, barang tak sampai, sudah diterima tapi tak dapat, kurier biadab |
| Payment / charges | payment, payment failed, double charged, charged but order failed, unauthorized transaction, payment pending | pembayaran, bayaran gagal, caj berganda, duit ditolak tapi pesanan tiada, transaksi tanpa kebenaran |
| Scam / fraud | scam, scammer, fraud, phishing, fake customer service, task scam | penipuan, kena tipu, scammer, pautan palsu, khidmat pelanggan palsu |
| Account / access | account, account suspended, account banned, account frozen, cannot login, verification failed, account hacked | akaun, akaun dibekukan, akaun disekat, tak boleh log masuk, akaun digodam, OTP tak sampai |
| Wrong / damaged / defective goods | wrong item, missing item, empty parcel, broken item, defective, not as described | barang salah, barang tak cukup, parcel kosong, barang rosak, barang tak sama |
| Authenticity / counterfeit | counterfeit, fake product, not authentic | barang palsu, bukan original, barang tiruan |
| Customer service / escalation | customer service, complaint, no response, case closed, keeps transferring | khidmat pelanggan, aduan, tak balas, tiada tindakan, layanan teruk |
| Orders / cancellation | order cancelled, cannot cancel, order stuck, seller cancelled, preorder delayed | pesanan dibatalkan, tak boleh batal, pesanan bermasalah, penjual batal pesanan |
| Seller conduct / disputes | seller problem, seller blocked me, seller not shipping, seller dispute | penjual, seller block, penjual tak pos barang, masalah penjual |
| Vouchers / promotions / pricing | voucher not working, voucher disappeared, cashback missing, price misleading, promotion misleading | baucar tak boleh guna, baucar hilang, pulangan tunai tak masuk, promosi mengelirukan, harga mengelirukan |
| Wallet / coins / balance | ShopeePay frozen, wallet balance missing, withdrawal failed, coins missing, top up failed | dompet dibekukan, baki hilang, pengeluaran gagal, syiling hilang, tambah nilai tak masuk |
| SPayLater / credit / debt | SPayLater, SPayLater late fee, SPayLater wrong bill, debt collection, credit limit | SPayLater caj lewat, bil SPayLater salah, kutipan hutang, faedah tinggi |
| Seller payout / settlement | seller payout, settlement delayed, funds withheld, seller withdrawal | bayaran penjual, bayaran tertangguh, wang ditahan, pengeluaran penjual gagal |
| Seller fees / penalties / appeals | seller fees, unfair penalty, appeal rejected, listing removed | yuran penjual, penalti tidak adil, rayuan ditolak, produk diturunkan |
| Return pickup / drop off | return pickup, return shipping fee, drop off rejected, return label | kutipan pemulangan, kos pemulangan, pusat drop off tolak, label pemulangan |
| Privacy / security | privacy, data leak, personal information exposed, OTP scam | privasi, kebocoran data, maklumat peribadi bocor, alamat bocor |
| Product safety / injury | caught fire, electric shock, injury, unsafe product, food poisoning | terbakar, renjatan elektrik, cedera, produk berbahaya, keracunan makanan, bateri meletup |
| Legal / regulator / public escalation | TTPM, KPDN, tribunal, police report, legal action, consumer rights | laporan polis, hak pengguna, tindakan undang undang, aduan pengguna |
| App / checkout / technical | app crash, cannot checkout, app error, order disappeared, cannot upload evidence | aplikasi terhenti, tak boleh checkout, ralat sistem, pesanan hilang, tak boleh muat naik bukti |
| Cross-border / customs / tax | customs, import tax, overseas shipping, customs stuck | kastam, cukai import, penghantaran luar negara, tersangkut kastam |

---

## 5. Platform layer

### Post identity (link → canonical ID)

| Platform | Accepted link forms | Canonical ID | Notes |
|---|---|---|---|
| XHS | `/explore/<24 hex>`, `/search_result/<24 hex>`, `/discovery/item/<24 hex>` on xiaohongshu.com / rednote.com | `xhs:<hex, lowercased>` | xhslink short links kept as unresolved identity |
| Threads | `/@handle/post/<code>`, `/t/<code>` on threads.com / threads.net | `threads:<code>` | shortcode is case-sensitive; same post under .net/.com or a renamed handle is one record |
| X | `/<handle>/status/<digits>`, `/i/web/status/<digits>` on x.com / twitter.com | `x:<digits>` | |
| TikTok | `/@handle/video/<digits>`, `/@handle/photo/<digits>` | `tiktok:<digits>` | vm./vt. short links rejected |
| YouTube | `/watch?v=<11>`, `/shorts/<11>`, `/live/<11>`, `youtu.be/<11>` | `youtube:<11-char id>` | id is case-sensitive; other query params dropped |

Links with credentials, ports, other hosts or non-post paths are rejected.

### Search URLs

| Platform | URL template (`{q}` = URL-encoded search) |
|---|---|
| Threads | `https://www.threads.com/search?q={q}&serp_type=default&filter=recent` |
| X | `https://x.com/search?q={q}&src=typed_query&f=live` |
| TikTok | `https://www.tiktok.com/search/video?q={q}` |
| YouTube | `https://www.youtube.com/results?search_query={q}&sp=EgIIAw%253D%253D` |

### Live layout findings (verified 30 Nov 2026)

- **Threads:** each post's time is a link to the post wrapping `<time datetime>`, so exact timestamps are available. Only about 3–9 posts render without scrolling. Like counts cannot be reliably tied to the Like button.
- **X:** each post is an `article[data-testid="tweet"]` with `tweetText`, `time[datetime]` and a like counter. Throttled with "Something went wrong" after 7 searches about 35 s apart, so X uses a 75 s gap. "Latest" still returns months-old posts when few match.
- **TikTok:** `search_video-item` wraps only the thumbnail; the caption, author and date sit in a sibling `search-card-desc` block, so cards are found by climbing from each video link. Dates show as `M-D` or `YYYY-M-D`. The Videos tab shows views, not likes.
- **YouTube:** not yet verified live. Old "sort by upload date" link did not work; the "This week" upload filter is used instead. Dates show as "4d ago" / "1mo ago"; only minutes, hours and days convert to a date. Likes are not shown in search results.
- **Browser automation limits seen:** a page-script result returned to an agent is truncated at about 1,000 characters, and output containing the page URL with a query string is blocked. Workaround used by an agent: write the result into the page and read the page text. The extension does not have this limit.

### Extractor: Threads

```javascript
function threadsExtract(MAX){
const visible=e=>!!e&&e.getClientRects().length>0;
const re=/^(?:https:\/\/(?:www\.)?threads\.(?:com|net))?\/@([A-Za-z0-9._]{1,30})\/post\/([A-Za-z0-9_-]{5,64})(?:[\/?#]|$)/;
const codeOf=a=>{const m=(a&&a.getAttribute('href')||'').match(re);return m?{handle:m[1],code:m[2]}:null;};
const codesIn=el=>{const s=new Set();for(const a of el.querySelectorAll('a[href*="/post/"]')){const c=codeOf(a);if(c)s.add(c.code);}return s;};
const cards=[],seen=new Set();let times=0;
for(const t of document.querySelectorAll('time[datetime]')){
 if(!visible(t))continue;times++;
 const a=t.closest('a[href*="/post/"]'),c=codeOf(a);
 if(!c||seen.has(c.code))continue;
 seen.add(c.code);
 const climb=(allowForeign)=>{let box=a,depth=0,foreign=null;
  while(box.parentElement&&depth<15){const p=box.parentElement,f=[...codesIn(p)].filter(x=>x!==c.code);
   if(f.length>allowForeign||(foreign&&f[0]!==foreign))break;if(f.length)foreign=f[0];box=p;depth++;}
  return {box,foreign};};
 const label=(t.innerText||'').trim();
 const drop=new Set([c.handle,'@'+c.handle,label,'Verified','Translate','More','Follow','·']);
 const clean=el=>(el.innerText||'').split('\n').map(x=>x.trim()).filter(x=>x&&!drop.has(x)&&!/^[\d.,]+\s*[KMkm万]?$/.test(x));
 let {box}=climb(0),lines=clean(box);
 // Quote posts: the outer post's own text sits above an embedded quoted post. Accept a wider block only when it
 // holds exactly one foreign post and one action bar (embeds have no Like button); strip the quoted post's lines.
 if(!lines.length){const r=climb(1);
  if(r.foreign&&r.box.querySelectorAll('svg[aria-label="Like"]').length===1){
   const qa=[...r.box.querySelectorAll('a[href*="/post/"]')].find(x=>codeOf(x)?.code===r.foreign);
   let qb=qa;while(qb&&qb.parentElement&&qb.parentElement!==r.box&&![...codesIn(qb.parentElement)].includes(c.code))qb=qb.parentElement;
   const quoted=new Set(qb?(qb.innerText||'').split('\n').map(x=>x.trim()):[]);
   lines=clean(r.box).filter(x=>!quoted.has(x));box=r.box;}}
 const likeIcon=box.querySelector('svg[aria-label="Like"]');
 const likeBtn=likeIcon&&likeIcon.closest('[role="button"]');
 const likes=likeBtn&&visible(likeBtn)?(likeBtn.innerText||'').trim():'';
 cards.push({href:'/@'+c.handle+'/post/'+c.code,text:lines.join('\n').slice(0,3000),likes_label:/^[\d.,]+\s*[KMkm万]?$/.test(likes)?likes:'',published_label:label,published_at:t.getAttribute('datetime')||''});
 if(cards.length>=MAX)break;
}
return {observed_at:new Date().toISOString(),publication_browser_offset_minutes:-new Date().getTimezoneOffset(),visible_time_elements:times,cards};
}
```

### Extractor: generic card reader (X, TikTok, YouTube)

```javascript
function cardExtract(cfg,MAX){
 const idRe=new RegExp(cfg.id),countRe=/^[\d.,]+\s*[KMBkmb万千]?$/,labelRe=cfg.label?new RegExp(cfg.label,'i'):null;
 const visible=e=>!!e&&e.getClientRects().length>0;
 const parse=a=>{const m=(a&&a.getAttribute('href')||'').match(idRe);return m&&m.groups&&m.groups.id?m.groups:null;};
 const idsIn=el=>{const s=new Set();for(const a of el.querySelectorAll(cfg.link)){const g=parse(a);if(g)s.add(g.id);}return s;};
 const leaves=el=>[el,...el.querySelectorAll('*')].filter(x=>visible(x)&&!x.children.length);
 const pickLink=box=>{const links=[...box.querySelectorAll(cfg.link)].filter(a=>parse(a));if(!links.length)return null;
  if(cfg.time){const withTime=links.find(a=>a.querySelector(cfg.time));if(withTime)return withTime;}return links[0];};
 let mode='seed',boxes=cfg.seed?[...document.querySelectorAll(cfg.seed)].filter(visible):[];
 if(!boxes.length){mode='link_climb';boxes=[];const seen=new Set();
  for(const a of document.querySelectorAll(cfg.link)){if(!visible(a))continue;const g=parse(a);if(!g||seen.has(g.id))continue;seen.add(g.id);
   let box=a,d=0;while(box.parentElement&&d<15){const ids=idsIn(box.parentElement);if(ids.size>1)break;box=box.parentElement;d++;}boxes.push(box);}}
 const cards=[],seen=new Set();
 for(const box of boxes){
  const a=pickLink(box),g=parse(a);if(!g||seen.has(g.id))continue;seen.add(g.id);
  const texts=[];for(const sel of cfg.text)for(const el of box.querySelectorAll(sel)){if(!visible(el))continue;const t=(el.innerText||'').trim();if(t&&!texts.includes(t))texts.push(t);}
  const kept=cfg.textMode==='first'?texts.slice(0,1):texts;
  const likeEl=cfg.like?[...box.querySelectorAll(cfg.like)].find(visible):null,likes=likeEl?(likeEl.innerText||'').trim():'';
  const timeEl=cfg.time?[...box.querySelectorAll(cfg.time)].find(visible):null;
  let label=timeEl?(timeEl.innerText||'').trim():'';
  if(!label&&labelRe){const hit=leaves(box).find(x=>labelRe.test((x.innerText||'').trim()));label=hit?(hit.innerText||'').trim():'';}
  cards.push({href:cfg.href.replace(/\{(\w+)\}/g,(_,k)=>g[k]||''),text:kept.join('\n').slice(0,3000),likes_label:countRe.test(likes)?likes:'',published_label:label,published_at:timeEl&&timeEl.getAttribute('datetime')||''});
  if(cards.length>=MAX)break;
 }
 return {observed_at:new Date().toISOString(),publication_browser_offset_minutes:-new Date().getTimezoneOffset(),container_mode:mode,result_cards_seen:boxes.length,cards};
}
```

Per-platform selector settings (converted into the `cfg` object above: seed→seedSelector, link→linkSelector, id→idRegex, href→hrefTemplate, text→textSelectors, textMode, like→likeSelector, time→timeSelector, label→labelPattern):

```json
{
 "x": {
  "seedSelector": "article[data-testid=\"tweet\"]",
  "linkSelector": "a[href*=\"/status/\"]",
  "idRegex": "^(?:https://(?:www\\.)?(?:x|twitter)\\.com)?/(?<handle>[A-Za-z0-9_]{1,15})/status/(?<id>\\d{5,25})(?:[/?#]|$)",
  "hrefTemplate": "/{handle}/status/{id}",
  "textSelectors": [
   "div[data-testid=\"tweetText\"]"
  ],
  "textMode": "first",
  "likeSelector": "[data-testid=\"like\"],[data-testid=\"unlike\"]",
  "timeSelector": "time[datetime]"
 },
 "tiktok": {
  "seedSelector": null,
  "linkSelector": "a[href*=\"/video/\"],a[href*=\"/photo/\"]",
  "idRegex": "^(?:https://(?:www\\.)?tiktok\\.com)?/@(?<handle>[A-Za-z0-9._]{1,24})/(?<kind>video|photo)/(?<id>\\d{8,25})(?:[/?#]|$)",
  "hrefTemplate": "/@{handle}/{kind}/{id}",
  "textSelectors": [
   "[data-e2e=\"search-card-video-caption\"]",
   "[data-e2e=\"search-card-desc\"]"
  ],
  "textMode": "first",
  "likeSelector": "[data-e2e=\"search-card-like-container\"]",
  "labelPattern": "^(?:\\d+[smhdw] ago|\\d{1,2}-\\d{1,2}|\\d{4}-\\d{1,2}-\\d{1,2})$"
 },
 "youtube": {
  "seedSelector": "ytd-video-renderer,ytd-reel-item-renderer",
  "linkSelector": "a[href*=\"/watch?v=\"],a[href*=\"/shorts/\"]",
  "idRegex": "^(?:https://(?:www\\.|m\\.)?youtube\\.com)?/(?:watch\\?(?:[^#]*&)?v=|shorts/)(?<id>[A-Za-z0-9_-]{11})(?:[&/?#]|$)",
  "hrefTemplate": "/watch?v={id}",
  "textSelectors": [
   "#video-title",
   ".metadata-snippet-text"
  ],
  "textMode": "all",
  "labelPattern": "^(?:Streamed )?\\d+\\s?(?:seconds?|minutes?|hours?|days?|weeks?|months?|years?|mo|s|m|h|d|w|y) ago$"
 }
}
```

If a platform changes its layout, the extractor falls back to climbing from post links and labels the result `link_climb`; a run full of `failed` searches with "layout change" means the selectors need updating.

---

## 6. Capture runner (browser extension)

Runs every search in the signed-in browser, one window per platform (tiled 2×2 so none is hidden; covered windows stop rendering). Platforms run side by side; each platform is strictly sequential. Progress is saved after every search; Start resumes; the capture file can be downloaded at any time.

Fixed gaps: Threads 35 s, X 75 s, TikTok 40 s, YouTube 35 s. Settle wait 8 s after page load; page load timeout 30 s.

**Block and empty-page rules:**

```javascript
const BLOCK_TEXT=/(log ?in|sign ?in|sign ?up) to (continue|see|view)|something went wrong|try again later|rate limit|too many requests|captcha|verify (that )?you('| a)re (a )?human|unusual traffic|suspicious activity|account (is )?(locked|suspended)/i;
const BLOCK_URL=/\/login|\/i\/flow|onboarding|accounts\.google\.com|consent\.youtube|\/challenge|\/captcha/i;
const NO_RESULTS=/no results|couldn.t find|no matching|tiada hasil|try searching for something else|did not match any/i;
```

**One search:**

```javascript
async function captureOne(tabId,p,q){
 const P=C.platforms[p],url=urlFor(p,q),navStart=Date.now();
 await chrome.tabs.update(tabId,{url});
 const loaded=await waitComplete(tabId,C.load_timeout_ms);
 await sleep(C.settle_ms);
 const tab=await chrome.tabs.get(tabId);
 const item={platform:p,query:q.label,url,observed_at:new Date().toISOString(),publication_browser_offset_minutes:-new Date().getTimezoneOffset(),cards:[],status:'failed',reason:''};
 if(BLOCK_URL.test(tab.url||'')){item.status='blocked';item.reason='Redirected to a sign-in/consent/challenge page';return {item,navStart,blocked:true};}
 try{
  const [{result:r}]=await chrome.scripting.executeScript({target:{tabId},func:P.extractor==='threads'?self.threadsExtract:self.cardExtract,args:P.extractor==='threads'?[C.max_posts]:[P.card,C.max_posts]});
  const [{result:page}]=await chrome.scripting.executeScript({target:{tabId},func:()=>(document.body&&document.body.innerText||'').slice(0,2000)});
  item.observed_at=r.observed_at;item.publication_browser_offset_minutes=r.publication_browser_offset_minutes;item.container_mode=r.container_mode??null;
  item.cards=r.cards.map(c=>({...c,text:String(c.text||'').slice(0,400)}));
  if(item.cards.length){item.status='complete';item.reason=loaded?'':'Page load event timed out; captured what was rendered.';}
  else if(BLOCK_TEXT.test(page)){item.status='blocked';item.reason='Block/error text on page: '+(page.match(BLOCK_TEXT)||[''])[0];return {item,navStart,blocked:true};}
  else if(NO_RESULTS.test(page)){item.status='complete';item.zero_results_confirmed=true;item.reason='Page explicitly showed no results';}
  else{item.status='failed';item.reason='No results rendered and no explicit no-results message (loading or layout change)';}
 }catch(e){item.status='failed';item.reason='Extractor could not run: '+String(e.message||e).slice(0,160);}
 return {item,navStart,blocked:false};
}
```

**One platform:**

```javascript
async function runPlatform(p,mode,cap,progress,slot){
 const P=C.platforms[p],have=new Set(cap.items.filter(i=>i.platform===p).map(i=>i.query));
 const queue=listFor(p,mode).filter(q=>!have.has(q.label));
 if(!queue.length){log(P.label+': nothing left for this mode.');return;}
 // Tile windows 2×2 so none is hidden behind another (Chrome pauses rendering in fully covered windows).
 const W=Math.floor(screen.availWidth/2),H=Math.floor(screen.availHeight/2);
 const win=await chrome.windows.create({url:'about:blank',focused:false,state:'normal',width:Math.max(W,500),height:Math.max(H,450),left:(screen.availLeft||0)+(slot%2)*W,top:(screen.availTop||0)+Math.floor(slot/2)*H});const tabId=win.tabs[0].id;
 log(P.label+': '+queue.length+' searches in its own window.');
 let blocked=false;
 for(const q of queue){
  if(stopRequested)break;
  if(blocked){cap.items.push({platform:p,query:q.label,anchor:q.anchor,category:q.category,url:urlFor(p,q),observed_at:new Date().toISOString(),publication_browser_offset_minutes:-new Date().getTimezoneOffset(),cards:[],status:'blocked',reason:'Not attempted: '+P.label+' was blocked earlier in this run'});await save(cap);progress();continue;}
  const {item,navStart,blocked:b}=await captureOne(tabId,p,q);
  Object.assign(item,{anchor:q.anchor,category:q.category});
  cap.items.push(item);cap.finished_at=new Date().toISOString();await save(cap);progress();
  log(P.label+' | '+q.label+' -> '+item.status+' ('+item.cards.length+')'+(item.reason?' — '+item.reason:''),item.status==='complete'?'':'warn');
  if(b){blocked=true;log(P.label+' stopped for this run. Check the account in a normal tab before the next run. No retry.','warn');}
  const wait=P.gap_ms-(Date.now()-navStart);if(wait>0&&!stopRequested)await sleep(wait);
 }
 try{await chrome.windows.remove(win.id);}catch{}
 log(P.label+': done.');
}
```

**Capture file format** (`schema: pulse-capture-1`): `config_version`, `mode`, `started_at`, `finished_at`, `items[]`. Each item: `platform`, `query`, `anchor`, `category`, `url`, `observed_at`, `publication_browser_offset_minutes`, `cards[] {href, text (≤400 chars), likes_label, published_label, published_at}`, `status` (complete / failed / blocked), `reason`, optional `zero_results_confirmed`.

---

## 7. Processing engine

**Per platform, per capture file:**
1. Preflight: integrity check of the master, backup, full test suite if the code changed.
2. Open a run ledger with the planned search list for the capture's run size; the run window opens at the capture's first observation.
3. For each captured search: apply the must-match filter (count drops), normalise cards (link → canonical ID, text, likes, publication), set status, checkpoint.
4. Translation plan: any text that is not plain English (non-ASCII letters, or 2+ common Malay / Indonesian / Tagalog function words) needs an English line. Plain ASCII is not proof of English.
5. Finalize: merge into the master, compute the delta, reconcile the day (MYT), write reports, verify integrity.

**Run delta**
- **New:** canonical ID never seen before.
- **Materially changed:** different non-empty text at the same capture scope, or other measured material change.
- **Unchanged repeat:** seen before, nothing material changed. Not highlighted.
- Only new and materially changed posts are highlighted as this run's developments.

**Publication time**
- Exact when the page gives a machine timestamp (`<time datetime>`), shown in MYT.
- Otherwise the visible label is parsed: "22m", "3h", "4d ago", "Yesterday 16:14", "11-28" → estimated minute or day. TikTok "6-11" (no year) gets the capture year, or last year if that date is in the future; "2021-6-14" is padded. Months and years ("1mo ago") stay as the label. Never inferred from post IDs.

**Market**
- Malaysia signals (Malaysia, Shopee MY, 🇲🇾, RM amounts, TTPM, KPDN, shopee.com.my …), Singapore, Philippines (pesos, GCash, Tagalog/Cebuano words, @shopee_ph) and Indonesia (Rp, .co.id, Indonesian slang, @shopee_id).
- Exactly one market signal decides; none or several conflicting signals = unknown, flagged for review.

**Triage (explainable rules, P0 highest)**
- **P0:** brand context + safety signal (fire, shock, injury, poisoning, privacy exposure). Immediate human assessment.
- **P1:** brand context + legal / regulator / leadership reference (TTPM, KPDN, police report, tribunal, named executives — matched as whole words), or a complaint above the engagement threshold (≥1,000 likes or ≥100 comments, or ≥200 likes/hour growth).
- **P2:** brand context + complaint or risk language. Allegation requires validation.
- **P3:** everything else; human review sampling.
- Topic: return/refund, logistics, fraud, service, seller, legal, safety, other. Pilot response targets: P0 15 min, P1 60 min, P2 24 h, P3 7 days. Owners are role routes to confirm (e.g. logistics → MY SPX + CS; fraud → MY Trust & Safety + CS).

**Handling recommendation**
- **Needs handling:** complaint, fraud or service-risk signal with Shopee/SPX context, or a specific help/appeal request.
- **No CS handling suggested:** promotional, tutorial or other-platform content; SPX stock-market posts.
- **Review needed:** ambiguous, too short, or relevance only from the search words.
- Always a suggestion, not an action taken. Nothing is sent automatically.

**Malay coverage (Dec 2026):** complaint and handling rules include Malay phrases (tak sampai, tak dapat, kena tipu, teruk, rosak, refund lambat, hilang, ditolak…) and Malay affiliate-promo markers (klik sini, beli sekarang, shopee short links…), with regression tests. On the first exhaustive capture this moved needs-handling from 13 to 62 posts and promos to no-CS-handling.

**Known triage gaps:** Indonesian, Tagalog and Cebuano complaints can still be under-scored. "No Return & No Refund" sale listings and job ads can trigger false P2s. Labels older than days ("1mo ago") stay text.

---

## 8. Outputs

| Output | Contents |
|---|---|
| Overall report (HTML) | platform overview (searches complete/partial/not captured, unique posts, new, needs handling, MY market), anchor scorecard, every post needing CS handling ranked by priority with English text and link, keep/watch/drop verdict per search, list of searches never captured |
| Combined workbook (XLSX) | Summary (live formulas per platform), Anchor scorecard, All Posts (platform, ID, link, searches, anchor, new, priority, topic, market, handling + reason, published, likes, original text, English), Searches (status, readable posts, needs-handling count, notes) |
| Per-platform dashboard (HTML) | review queue with original text first and English below, publication, likes, priority, handling, social-listening summary, run delta |
| Per-platform tracker (CSV) | one row per post in the master |
| Run summary / digest | capture health, coverage, counts, caveats |
| Running master per platform | every post ever captured, de-duplicated across runs; later runs mark repeats unchanged |
| **Repository (HTML + CSV)** | every post ever captured on **all platforms**, one row per post: first/last seen, times seen, priority, topic, market, handling, published, likes, text, English, link; NEW only for posts first imported by the latest capture; filter/search/sort/export in the page |

Search verdicts: keep = 2+ posts needing handling; watch = 1; drop? = complete but none; no data = not captured.

---

## 9. How to run

**One-time setup**
1. Clone the repository, branch `feat/threads-adapter` (until merged). Install Node 18+ and Python 3 with `openpyxl` (`pip install openpyxl`).
2. Build the extension: `node tools/pulse-runner/build-extension.mjs`
3. Chrome → `chrome://extensions` → Developer mode on → Load unpacked → select the extension folder inside `tools/pulse-runner`. Pin **PULSE Runner**.
4. In the same Chrome profile, sign in to Threads, X and TikTok with team accounts. YouTube works signed out.

**Google Sheet mode (recommended)**
1. Paste the generated Sheets script into the master sheet (Extensions → Apps Script), deploy it as a web app (execute as me), run PULSE → Set up, copy the URL and token into the runner, Test.
2. The extension runs on a built-in schedule (default: core every 60 minutes) and sends each finished search to the sheet, with a retry queue if the sheet is unreachable.
3. The sheet runs the same bundled engine as the local pipeline (identical priority, handling, market and date on a 118-post comparison), appends new posts, updates repeats (last seen, times seen, likes; re-triages if the text changed), logs every search, keeps live per-platform tabs, and serves a dashboard with platform tabs.

**Local mode (optional)**
1. Start the watcher (keeps running; can start at login). It watches `Downloads/pulse-captures`, imports each new capture once (content hash), archives it, and rebuilds the repository and that scan's report.
2. In the runner: hourly, automatic save on, repeat every 60 minutes, Start. The runner saves each finished run silently and clears it from the browser only after Chrome confirms the file is complete.

**Each run (manual)**
1. Click PULSE Runner → choose run size (hourly every hour; sweep daily; exhaustive rarely) → tick platforms → Start. Switching run size needs Download, then Clear saved results first. Keep the work windows open and uncovered; stop the laptop sleeping.
2. Click **Download capture file** (any time; the run continues).
3. In a terminal at the repository root: `node tools/pulse-runner/ingest.mjs <capture file>`
4. Open the overall report and workbook in the new report folder; per-platform dashboards sit beside them. The running master per platform builds up across runs.

**When something goes wrong**
- A platform shows blocked: open it in a normal tab, check the account (sign in again, clear any challenge), then run again. Never retry automatically.
- Many `failed` with "layout change": the platform changed its page; update its selectors, run its tests, rebuild the extension.
- Import refuses because an earlier run is still open: that run was interrupted; inspect it rather than replaying.

**Changing what is searched**
- Anchors, run sizes and the must-match filter live in the runner's search settings; issue terms live in the shared issue taxonomy. Rebuild the extension after changes. Searches not in the current list are skipped at import.

---

## 10. Status and evidence

| Platform | Capture method verified live | Notes |
|---|---|---|
| XHS | Yes (pilot, ~6 live runs) | Last good run: 105 unique posts, 2/16 complete and 14 partial (mostly the old "12 as quota" mistake), dates 105/105, likes 101/105. Schedules paused; deployed code version differs from the repository copy. |
| Threads | Yes | Exact timestamps; fresh posts (minutes–hours old); results are mostly Indonesia and Philippines unless a Malaysia anchor is required. |
| X | Yes | Exact timestamps and likes; throttles quickly; many results are old or investor posts. |
| TikTok | Yes (after layout fix) | Captions and dates; most real Malaysian complaints found so far; captions only (spoken or on-screen complaints missed). |
| YouTube | No | Few fresh complaints in testing; complaints tend to sit in comments, which are not collected. |

Engine verification: shared engine reproduces the XHS reports byte-for-byte on the archived 232-post state; all 232 historical XHS posts re-score identically after the multi-platform and Malay rule changes (only a synthetic Malay demo post changed, now correctly needs handling); offline test suites pass for all platforms; the capture → import → reports chain was rehearsed end to end (full run, blocked platform, missing searches) with zero workbook formula errors.

**Open gaps**
- No automatic translation of non-English posts.
- No comments, replies, images, video content or OCR.
- Chinese-language Malaysian complaints not searched (no Malaysia-only Chinese anchor).
- Triage precision and recall not yet measured on a reviewed sample; thresholds and owners not approved.
- The official Threads API route exists (keyword search with an access token, 2,200 searches per user per 24 h, public results only after Meta approves the keyword-search permission) but is not in use.
