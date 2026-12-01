# PULSE Runner — run it yourself, no AI tokens

Full self-contained reference (principles, framework, extractors, rules): `docs/PULSE_core_reference.md`.

Two steps: a Chrome extension captures, one command builds every report. Both are deterministic.

## One-time setup

1. `git clone` this repo (branch `feat/threads-adapter` until merged). Needs **Node 18+** and **Python 3 with openpyxl** (`pip install openpyxl`).
2. `node tools/pulse-runner/build-extension.mjs` — builds the extension from the tested extractors.
3. Chrome → `chrome://extensions` → turn on **Developer mode** → **Load unpacked** → pick `tools/pulse-runner/extension`.
4. In the same Chrome profile, be signed in to Threads, X and TikTok (team accounts). YouTube works signed out.

## Google Sheet mode (recommended): hourly, hands-off, no files

Each search goes straight from the extension into a Google Sheet. The Sheet runs the same engine as this repo (verified identical verdicts), keeps **one row per post** (repeats only update "Last seen" and "Times seen"), logs every search, has a live tab per platform, and serves a dashboard.

**One-time setup (≈5 min)**
1. Open the master sheet (or any new Google Sheet) → **Extensions → Apps Script**. Delete the sample code, paste the whole of `tools/pulse-runner/sheets/PULSE.gs`, save.
2. **Deploy → New deployment →** type **Web app**, Execute as **Me**, Who has access **Anyone** (or anyone in your company) → Deploy → authorise.
3. Back in the sheet, reload it → menu **PULSE → Set up / connection details**. It creates the tabs (Repository, Scans, Threads, X, TikTok, YouTube) and shows the **web app URL** and **token**.
4. In the PULSE Runner page: paste URL and token → **Save** → **Test** (adds a "connection test" row to Scans).
5. Schedule is **on by default: core every 60 minutes**. Keep Chrome open and the computer awake. Change the size or interval on the runner page.

**What you get**
| Where | What |
|---|---|
| Sheet → Repository | every post ever captured, all platforms, one row per post: first/last seen, times seen, priority, topic, market, handling, published, likes, first search, anchor, text, changed-at; **Status / Owner / Notes** columns for the team (never overwritten) |
| Sheet → Threads / X / TikTok / YouTube | live filtered views of Repository per platform, sorted by priority then last seen |
| Sheet → Scans | one row per search: status, captured, kept, dropped (no MY anchor), new, repeats |
| Web app URL | dashboard: tabs All / Threads / X / TikTok / YouTube, KPIs, filters, NEW in last 24 h, recent searches; refreshes every 5 min |

If the sheet can't be reached, results queue in the extension and are sent on the next attempt; nothing is dropped. When the engine changes, rebuild with `node tools/pulse-runner/sheets/build-apps-script.mjs`, paste the new `PULSE.gs`, and **Deploy → Manage deployments → Edit → New version**.

## Local mode (optional): watcher + HTML repository on this computer

1. Start the watcher once: double-click `tools/pulse-runner/start-watcher.cmd` (or `node tools/pulse-runner/watch.mjs`). To start it at every login: Win+R → `shell:startup` → put a shortcut to `start-watcher.cmd` there.
2. In the PULSE Runner page: choose **hourly**, keep **Save the capture file automatically** ticked, tick **Repeat every 60 minutes**, press **Start**, and leave the tab open.
3. Each finished run is saved to `Downloads\pulse-captures\`; the watcher imports it within ~15 s, moves it to `captures/`, and updates:
   - `repository/PULSE_repository.html` — **every post ever captured, all platforms, one row per post** (repeats merged; NEW badge only for posts first seen in the latest scan; filters, search, sort, CSV export)
   - `repository/PULSE_repository.csv` — same data for Excel
   - `reports/<scan time>/PULSE_report.html` + `PULSE_tracker.xlsx` — that scan only
   A file is imported once (content hash); a failed import stays in the inbox with the reason in the watcher window.

## Each run (manual)

1. Click the **PULSE Runner** icon → pick a **run size** → tick platforms → **Start**. One window per platform opens, tiled so none is hidden; leave them open and uncovered.
   - Every search contains a Malaysia anchor: `"Shopee Malaysia"`, `@shopeemy`, `@shopee_my` (Threads), `shopeemy`, `"Shopee MY"`, `#shopeemalaysia` (`queries.json`).
   - Each anchor is searched **alone** (newest posts about Shopee MY, any issue) and **combined with issue terms** from the XHS taxonomy (22 categories, 113 English + 101 Malay terms).
   - X uses OR-search, so one search covers every anchor × every term of a category.

   | Run size | Threads | X | TikTok | YouTube | Use for |
   |---|---|---|---|---|---|
   | hourly | 6 (~4 min) | 1 | 5 | — | every hour: each anchor alone, newest first (YouTube excluded: few fresh complaints) |
   | core | 66 (~38 min) | 15 (~19 min) | 45 (~30 min) | 45 (~26 min) | a few times a day, 10 priority categories |
   | sweep | 138 (~80 min) | 27 (~34 min) | 93 (~62 min) | 93 (~54 min) | daily, all 22 categories |
   | exhaustive | 1,284 (~12.5 h) | 27 (~34 min) | 1,070 (~12 h) | 1,070 (~10 h) | rarely; every anchor × every term |

   Switching run size: Download, then Clear saved results, then Start (one run size per capture file).
   Platforms run side by side, so total time ≈ the slowest platform. Fixed gaps: Threads 35 s, X 75 s, TikTok 40 s, YouTube 35 s.
   - A platform stops on any login wall, CAPTCHA or error page ("Something went wrong") and is marked blocked. No retry.
   - Progress is saved after every search; **Start** again resumes; **Stop** is safe.
2. Click **Download capture file**.
3. Run: `node tools/pulse-runner/ingest.mjs ~/Downloads/pulse-capture-*.json`

Output folder `reports/<time>/`:

| File | What |
|---|---|
| `PULSE_report.html` | Overall: platform overview, English-vs-Malay term scorecard, every post needing CS handling, keep/drop verdict per search |
| `PULSE_tracker.xlsx` | Summary (formulas), Scorecard, All Posts (links, original text), Searches |
| `threads/` `x/` `tiktok/` `youtube/` | `dashboard.html`, `tracker.csv`, `run-summary.md`, `digest.md` per platform |

Each platform's master (`platforms/<name>-live/`, git-ignored) is reused, so repeat posts show as unchanged and only new or changed posts are highlighted — same as XHS.

## Settings you may want to change

- **Anchors:** `queries.json → anchors`. **Issue terms:** `packages/core/config/issue-taxonomy.json` (shared with XHS). Rebuild the extension after editing either.
- **Must-match filter** (`queries.json → must_match`): a post is kept only if its text contains a Malaysia anchor ("Shopee Malaysia", "Shopee MY", @shopeemy / shopee_my, #shopeemalaysia, shopee.com.my). Dropped posts are counted in each search's reason; the capture file keeps everything.
- **Anchor scorecard:** the report and the workbook show which anchor finds the most posts needing handling, so you can prune weak anchors.
- **Page layout changes:** if a platform's run shows `failed` with "layout change", update its selectors in `platforms/<name>/config/browser.json`, run that platform's tests, rebuild the extension.

## What it does not do

No translation (non-English posts show original text; dashboards list the backlog). No comments, replies, images or video content. No scrolling — first 12 visible results only. Not full-platform coverage. Allegations are unverified.

## Verified (2026-11-30)

Extractors checked live: Threads (exact times), X (exact times, likes), TikTok (captions + dates after a selector fix). YouTube not yet checked live. Import + reports tested end to end on real posts captured that day: all files generated, workbook recalculated with 0 formula errors.
