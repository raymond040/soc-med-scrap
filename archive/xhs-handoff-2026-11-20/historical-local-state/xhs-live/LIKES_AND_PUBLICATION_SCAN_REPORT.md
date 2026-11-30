# Fresh scan: likes and publication labels

## Presentation update: English and calculated dates

All **143 current-scan titles** now have English translations, as do all **168 titles** in the cumulative dashboard. These are AI translations of captured titles, not uncaptured full posts. Original titles remain available on each card and in CSV. Ambiguous, clipped and emoji-only titles are marked rather than completed by guesswork. No new browser scan was performed for this presentation update.

Publication highlights now use **YYYY-MM-DD HH:mm MYT** where time can be calculated, or **YYYY-MM-DD** when only a date is available:

- `昨天 16:14` → **2026-11-17 16:14 MYT** (4:14 PM).
- `40分钟前`, captured on 2026-11-18 at 09:59:37 MYT → **≈ 2026-11-18 09:19 MYT**.
- `03-08` → **≈ 2026-03-08 · year assumed; time not provided**. Missing years use the most recent non-future matching calendar date, explicitly as an assumption.
- Whole-day elapsed labels produce approximate calendar dates without an invented clock time.

The New Posts section now shows **1 date-confirmed + 7 estimated posts** for 17–18 November. Estimated dates are separate from source/calendar-confirmed counts. Original labels, capture times and conversion basis remain available for audit. Exact platform timestamps remain unavailable; calculated/assumed values are not claimed as source timestamps.

Latest regression suite: **84/84 passed**.

## Original scan result

Scanned the 15 requested English search phrases on 18 November 2026, approximately **09:58–10:02 MYT/SGT (UTC+08:00)**, using the existing signed-in RedNote browser session.

| Metric | This scan |
|---|---:|
| Completed search queries | 15 |
| Note-card observations | 170 |
| Readable-title observations | 165 |
| Missing-title observations excluded from ingestion | 5 |
| Distinct ingested posts | 143 |
| Posts with numeric like counts | 141 |
| Posts with non-numeric `Like` labels, kept unknown | 2 |
| Posts meeting the supplied ≥20-like threshold | 72 |
| Posts with visible publication labels | 143 |
| Posts with resolvable calendar dates | 17 |
| Exact publication timestamps captured | 0 |

These are first-batch observed results, not all matching posts or confirmed complaints. The 72-post threshold group includes promotions and unrelated content. Broad SPX searches also returned stock-market posts.

## Publication precision

| Visible evidence retained | Distinct posts | Handling |
|---|---:|---|
| Full year-month-day | 16 | Stored as a calendar date, with no invented time |
| `昨天 16:14` (yesterday 16:14) | 1 | Displayed verbatim; calendar date resolved to 2026-11-17 using capture time and verified browser UTC offset +480 minutes; no second-precision timestamp |
| Month-day only, e.g. `03-08` | 97 | Kept as month/day with year unknown; no year inferred from note ID |
| Relative label, e.g. `40分钟前`, `2小时前`, `2天前` | 29 | Preserved as approximate display label, not converted into exact publication time |

The New Posts summary shows **1 calendar-date-confirmed post** in 17–18 November, plus **3 separate minute/hour-label candidates**. These are not a complete count of new posts. Two candidates are SPX stock-market content and need relevance review.

Example: `🇲🇾在大马网购！Shopee VIP也太会省了吧🛍️` had **12 likes**, with the displayed label **`昨天 16:14`**. The display label, resolved calendar day, precision and basis are all retained separately from the scan timestamp.

## Dashboard and exports

- Current-scan-only dashboard: `scans/2026-11-18-likes/report/dashboard.html` (143 posts).
- Current-scan-only tracker: `scans/2026-11-18-likes/report/tracker.csv`.
- Cumulative dashboard: `report/dashboard.html` (168 posts across scans; 25 earlier posts were not recaptured, so they still lack the enriched metadata).
- Tracker columns now include captured likes, raw like label, resolvable publication date, raw publication label, precision and basis. Each detailed dashboard card displays publication evidence separately from observation time.
- The viral/new-post summaries are now populated from captured fields. Actions remain unrecorded unless explicit source action evidence exists.
- Source links remain search fallbacks with clean direct URLs labelled unverified. This scan did not implement permanent original-link retention.

## Testing and access

- 78/78 local regression tests passed, including publication metadata refresh, ambiguous dates, yesterday-with-clock handling and separation of relative candidates from date-confirmed counts.
- Live capture used visible DOM fields only; no hidden state, private APIs, credentials, author-profile exports or signed navigation parameters were persisted in the scan exports.
- Some searches initially rendered an incomplete shell; the collector checked the loaded page and captured the existing results without treating the shell as zero results.
- No visible login, CAPTCHA or rate-limit challenge appeared in the completed captures. This does not guarantee future unattended access or absence of unseen platform controls.
- No social actions were performed, no alerts were sent and **no hourly schedule was enabled**.

## Scope

Queries: Shopee Malaysia; Shopee MY; Shopee scam; Shopee refund; Shopee seller; Shopee delivery; Shopee customer service; Shopee complaint; Shopeepay; SPX; SPX express; Shopeekpdn; Shopee escalation; Shopeemalaysia TTPM; ttpm.

Default All/general ranking; first 12 rendered sections per query, including non-note inserts; no exhaustive scrolling or recency filter. Post bodies, images and comments were not captured in this scan.
