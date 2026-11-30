# Threads PULSE

Threads collector for the PULSE suite. Results go to the shared engine in [`packages/core`](../../packages/core) for dedup, triage, reports and tracking — the same pipeline proven on XHS.

Two collection lanes feed **one** master (a post found by either is one record; run one lane at a time):

| Lane | How it collects | When to use |
|---|---|---|
| **Browser lane** — same as XHS | A browser agent uses a Threads session a person signed into, reads the first 12 visible search results per query, fixed 30 s gap, stops on any restriction. See [`docs/BROWSER_LANE.md`](docs/BROWSER_LANE.md) and [`schedulers/hourly-browser.prompt.txt`](schedulers/hourly-browser.prompt.txt). | Now, without API approval |
| **API lane** | Official `keyword_search` with an access token. Deterministic, no model tokens, sanctioned by Meta. Sections 1–3 below. | Once Meta approves `threads_keyword_search` |

Neither lane imitates a human (no random clicks, scrolling or stealth), matching the XHS guardrails.

**Status (2026-11-30):** both lanes built and tested offline (26 API-lane + 8 browser-lane tests, plus the 170 core assertions). **Neither has run against live Threads yet.** The browser extractor was checked on a synthetic page only.

---

## 1. API lane: get access (one-time)

You need a Threads **access token**, not an account password. Never paste the token into chat, a ticket or a commit.

1. Create an app at [developers.facebook.com](https://developers.facebook.com) with the **Threads API** use case.
2. Add the permissions `threads_basic` and `threads_keyword_search`.
3. Generate a token for the Threads account that will run the searches (Graph API Explorer works for testing).
4. **Submit `threads_keyword_search` for App Review.** Until Meta approves it, search only returns posts from the token's own account. The collector detects this, excludes those posts and warns you — it will not silently pretend to work.

Limits to know (from Meta's docs, Jan 2026):

- 2,200 searches per user per rolling 24 h, shared across all apps for that user. Only searches that return results count. The collector budgets 1,000 by default (`config/collector.json`).
- Meta returns an empty result for keywords it deems sensitive. An empty query is labelled "no matches, or withheld".
- No like/comment counts for other people's posts. Engagement shows as **unknown**, never zero.

## 2. Run

```sh
cd platforms/threads
export THREADS_ACCESS_TOKEN=...            # from your secret store, not typed into history
node scripts/collect.mjs check-access      # verifies the token; no search, no quota used
node scripts/collect.mjs cycle --no-jitter # first supervised run
node scripts/collect.mjs status            # gate, quota, last run — no API call
```

Outputs go to `platforms/threads-live/` (git-ignored; override with `THREADS_PULSE_ROOT`):

| Path | What |
|---|---|
| `running/dashboard.html`, `running/tracker.csv` | Cumulative deduplicated repository |
| `daily/YYYY-MM-DD/` | Posts seen on that MYT day |
| `runs/<run-id>.md`, `.summary.json`, `.collector.json` | Capture health, new/changed/unchanged counts, warnings |
| `runs/<run-id>.translation-plan.json` | Non-English texts still needing an English line |
| `control/browser-safety.json` | Access gate. If `paused: true`, a person must review and clear it |

For hourly runs, schedule `node scripts/collect.mjs cycle` (cron, Task Scheduler, etc.). Keep **one** scheduler per output folder. The start-time spread (0–10 min) only avoids every job firing on the minute.

## 3. How a cycle works

1. Refuses to start if the gate is paused or the 24 h budget can't cover the worst case.
2. Calls `/me` to confirm the token and learn the owner's handle (to exclude own posts).
3. Runs the core preflight: full test suites run whenever any Threads or core source changes.
4. For each query in `config/queries.json`: one `keyword_search` call (`RECENT`, time-windowed since the last complete run with 2 h overlap), up to 2 pages of 50. Fixed 3 s gap between calls.
5. Checkpoints every query, then finalizes: dedup by post shortcode, rule triage, run delta, daily reconciliation, reports, integrity check.

Stops without retrying on: expired token (`login_required`), rate limit (`rate_limit`), permission errors (`access_restricted`). The gate stays paused until a person clears it.

## 4. Design choices you should know

- **Official API only.** No browser automation, randomised clicking or behavioural mimicry. Meta's terms prohibit automated collection without permission; the API *is* the permission, so there is nothing to disguise.
- **Identity:** `threads:<shortcode>` (case-sensitive). The same post seen under threads.net / threads.com or after a handle rename is one record.
- **Privacy:** the author handle is used once to exclude the token owner's posts and is not stored as a field. The stored link is the API permalink, which contains the handle, because it is the only link form verified to open.
- **Market:** Threads search is not geo-filtered. Market stays `unknown` unless the text signals it (e.g. TTPM → MY).
- **Text-less posts** (image/video only) are counted and keep the query `partial`, because a complaint could be in the image.

## 5. Not done yet

- Live run against the real API (needs a token; ideally an App-Review-approved app).
- Query seeds are **unvalidated** starters for MY (EN/MS/ZH). Benchmark against known sentinel posts.
- Triage rules cover EN/MS/ZH. ID, TH, VN and TW-Traditional complaint vocabulary needs adding before using this for those markets.
- Replies to matched posts, images/OCR and engagement counts are not collected.
- English translation of non-English posts is planned per run but not auto-filled (same as XHS).

## 6. Tests

```sh
node tests/run.mjs                                    # 26 API-lane tests (simulated API)
node tests/browser-lane.mjs                           # 8 browser-lane tests (synthetic page)
for t in ../../packages/core/tests/*.mjs; do node "$t"; done   # 170 core assertions
```
