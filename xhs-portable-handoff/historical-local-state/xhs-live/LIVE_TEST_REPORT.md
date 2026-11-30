# Real-account RedNote search test

**18 November 2026, approximately 09:31–09:32 Singapore time (UTC+8).**

## Result

Signed-in native RedNote search returned results for **15/15 English queries**. Sample: **170 note-card observations, 164 readable-title observations, 138 distinct note IDs**. Six observed cards had no readable title and are not in the triage queue. 26 title observations repeated an ID across queries; these are not 26 additional posts.

No login/CAPTCHA/rate-limit message was observed during the successful search sample. This does **not** establish future availability or absence of platform-side detection. No cookies, credentials, author profiles or signed URL parameters were saved in the captured data.

## Scope and limitations

- Maximum first 12 rendered sections per query, which include related-search inserts: **not** all results or guaranteed 12 posts/query. Default All/general ranking; no recency or publication-date filter was applied. No exhaustive scrolling.
- Titles only. Full body, images/OCR/video, comments, engagement and exact publication timestamps were not captured. A title with no risk terms is not proof a post is safe.
- Attempted detail review: a card click was intercepted by the fixed Notifications navigation; that navigation was inspected and not blindly repeated. A subsequent clean note-detail URL returned error code **300031, page unavailable**. No full-body evidence was acquired. This is not enough to conclude that the account was banned or why that note URL failed.
- Broad **SPX** returned stock/index-trading material as well as delivery content. **TTPM** returned unrelated consumer disputes. Brand/market relevance needs manual confirmation. Shopee-only/market queries also returned promotional content; English search strings returned Chinese titles.
- Current reports use unvalidated keyword rules and have title-only blind spots. No confirmed incident counts or capture-rate estimates are asserted.

## Deduplication / processing test

The first local processing run consumed 164 title observations and created **138 posts**, with 25 identical duplicate observations and one changed observation of an already-seen note. It established a historical/initial baseline with **zero alert drafts**. An immediate **offline replay of the same captured file** produced 164 duplicates, no new posts and no alert drafts. That replay was not a second browser scan and does not establish long-term session retention.

## Query results

| Query | Observed note cards | Readable titles | Missing title |
|---|---:|---:|---:|
| Shopee Malaysia | 11 | 10 | 1 |
| Shopee MY | 11 | 11 | 0 |
| Shopee scam | 12 | 12 | 0 |
| Shopee refund | 11 | 10 | 1 |
| Shopee seller | 11 | 9 | 2 |
| Shopee delivery | 11 | 11 | 0 |
| Shopee customer service | 11 | 11 | 0 |
| Shopee complaint | 12 | 12 | 0 |
| Shopeepay | 11 | 11 | 0 |
| SPX | 11 | 11 | 0 |
| SPX express | 11 | 10 | 1 |
| Shopeekpdn | 12 | 11 | 1 |
| Shopee escalation | 12 | 12 | 0 |
| Shopeemalaysia TTPM | 12 | 12 | 0 |
| ttpm | 11 | 11 | 0 |

## Example candidate titles (allegations, not verified incidents)

- [差点被 Shopee Scam](https://www.rednote.com/discovery/item/6880827a000000000d018562) — possible scam warning.
- [千辛万苦Dyson V8 Cyclone 成功退款🥲](https://www.rednote.com/discovery/item/6ae81ef1000000000a03a8ed) — refund-related title; **not proof of the original Forrest hair-dryer case**.
- [申訴kpdn shopee 賣家](https://www.rednote.com/discovery/item/6aa1410e000000001401c483) — possible regulator/complaint context.

Clean note links are stable identity references, not guaranteed working navigation; RedNote may require native search context to open them. Search the exact title if a clean link is unavailable.

## Hourly pilot proposal — not yet enabled

Repeat the same bounded 15 English queries on the hour; compare note IDs against the durable baseline; record partial/failed/blocked states; produce a candidate digest in the scheduled run only. No social actions, outbound messages, Google Sheet edits, blind retries or 716-query sweep. Stop on authentication/CAPTCHA/rate limits and request intervention. This pilot monitors the first ranked result batch, not all newly published content.

SeaWork must stay open, online and the computer awake. No always-on cloud collector is deployed. Session reuse across an hour or restart remains unverified.
