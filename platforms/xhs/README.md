> **Status note (2026-11-30, repo cleanup):** This is the XHS platform package, moved here from `/xhs-pulse`. Source is byte-identical to the handoff bundle (release hash `722356c4…`), which is **not** verified identical to the last deployed release (`d83fdc07…`). Some figures below are historical (e.g. "68 local tests" — current count is 170 assertions across 7 suites). For current status and the multi-platform plan, see the [root README](../../README.md); for full history, [`archive/xhs-handoff-2026-11-20/MASTER_HANDOFF.md`](../../archive/xhs-handoff-2026-11-20/MASTER_HANDOFF.md). When deploying with the original layout, copy this folder to `<root>/xhs-pulse` beside `<root>/xhs-live`.

# XHS PULSE — working monitoring/triage pilot

**Built for Raymond / MY CS, 17 November 2026. Internal use.**

This is a tested extension of the **existing MY scraper output**, not a claim to have a complete XHS feed. It automatically imports captured notes, deduplicates them, suggests risk/operational routes, drafts alerts, renders a dashboard, and tracks owned follow-up. It can run repeatedly without re-alerting unchanged historical records.

**Verified:** 68 local tests; real Google Sheets export wrapper; two complete sheet-to-triage cycles over 705 records; second cycle 705 duplicates, zero new posts, zero alert drafts. See `docs/TEST_REPORT.txt` and `docs/ASSESSMENT.md`.

**Not live-verified:** new XHS discovery, Chrome extension installation/current XHS selectors, licensed-feed supplier, optional AI endpoint, external alert delivery, production hosting. No background service, external messages, or Google Sheet edits were created.

## Start in two minutes

Requires Node.js 18+; no npm packages or install step. Tested here on Node 24.13.2-pre.

```sh
node tests/run.mjs
node src/cli.mjs ingest --input fixtures/demo.json --state .local/demo-state.json --out .local/demo-report --mode live
node src/cli.mjs alerts --state .local/demo-state.json --out .local/demo-outbox.json
node src/cli.mjs plan --out .local/search-plan
```

Open `.local/demo-report/dashboard.html`. Fixture posts are **synthetic**, not fetched from XHS. Alert output is **drafts only**.

## Run on the team's existing scraper

Use the supplied `XHS Output` Google Sheet, with authorized `gws` already available in the runtime. SeaWork uses its managed Google OAuth route; do not paste credentials into code or chat.

```sh
node scripts/cycle.mjs SPREADSHEET_ID data/state.json data/report
```

The first cycle establishes a **backfill baseline**, with no alert flood or fresh-case SLAs. Subsequent cycles ingest only genuinely changed/new observations into live handling. Unchanged baseline rows remain backfill. Each cycle reads the current XHS output, processes locally, and removes its temporary raw sheet export. This reads **existing scraper output only**—it cannot recover posts missed upstream.

For one-off manual export, download the XHS tab as CSV or use an approved Google Sheets values response:

```sh
node src/cli.mjs ingest --input xhs-export.csv --state data/state.json --out data/report --mode backfill
```

The adapter expects the current headers (`Post Link`, `Post Content (Ori)`, etc.). Column mapping retains legacy topic/action as reference, but does not interpret “NFA” as verified resolution or overwrite the original sheet.

For recurring execution, configure your approved scheduler to run `scripts/cycle.mjs` at the agreed cadence. **No scheduler has been installed.** Keep one durable state file and one writer per deployment. In SeaWork, every GWS invocation must select the matching GWS skill and intended Google account. The export wrapper was runtime-tested here; production authorization/refresh remains an operator responsibility.

## Other collection paths

- **Browser-assisted:** `extension/` captures visible text only, after an explicit click on a permitted XHS session. Experimental card selectors; selected-text fallback. No hidden APIs, login automation, cookies, request signing, scrolling, CAPTCHA solving, proxy rotation, or stealth. See `docs/CAPTURE.md`.
- **Approved supplier/export feed:** `poll --feed-url ... --approved-feed`. Contract is `{records: [...], next_cursor: null|string}`. All pages are checked before ingestion; limit 20 pages / 20 MB / 10,000 records. HTTP errors, business errors, HTML, repeated cursors, and incomplete pagination stop the cycle. Optional `PULSE_FEED_TOKEN` is passed as a Bearer token to that explicitly configured HTTPS endpoint. No supplier was selected or validated.
- **Export inbox:** `watch --inbox inbox --state data/state.json --out data/report --mode live --interval 60`. Processes local completed JSON/JSONL/CSV files, not XHS itself. Write `.part` first and atomically rename on completion. Bounded 100 eligible files checked per pass; archive older files to keep the inbox small. For first import, establish the baseline with `ingest --mode backfill` before enabling live intake.
- **Manual/OCR:** supply text and/or `ocr_text`, plus a note URL and evidence reference. OCR engine and screenshot acquisition are not included. Image-only cases must be reviewed, not treated as no complaint.

## What each cycle produces

| File | Purpose |
|---|---|
| `dashboard.html` | Offline read-only filters, evidence terms, routes, quality caveats, root-cause workstream |
| `tracker.csv` | Spreadsheet-safe review/export; no direct writeback |
| `summary.json` | Counts, source-health warning, coverage and topic candidates |
| `digest.md` | Observed-corpus summary and last-7-day collector-timestamped themes; not a full-platform trend |
| `issues.json` | Owned containment, fixes and verification register |
| persistent state | Dedup keys, bounded engagement snapshots/revisions, decisions, audit and draft alerts |

The state is JSON with an exclusive lock and atomic rename. One malformed record rejects the batch before any state write. Do not share the state over an unreliable network filesystem or run many writers. This is a single-operator pilot, not an enterprise multi-user case system.

## Review / ownership / closure

Suggested routes are role placeholders, **not assigned PICs**. Configure names and thresholds with MY CS/SM/PR first. Defaults in `config/policy.json` are explicitly unapproved pilot assumptions, not company policy or the incident's original severity taxonomy.

```sh
node src/cli.mjs update --id xhs:NOTE_ID --patch examples/decision.json --state data/state.json
node src/cli.mjs issue --input examples/issue.json --state data/state.json
node src/cli.mjs report --state data/state.json --out data/report
node src/cli.mjs review-alert --id ALERT_ID --decision approved --reviewer CS-duty --state data/state.json
```

Replace the example's synthetic post IDs with real IDs before use. Acknowledgment requires an owner. Closing a post requires owner and closure evidence. Systemic issues separately require confirmed root cause, deployed permanent fix, and outcome evidence before verification/closure. Four/eight-week review dates are generated from deployment, but reviews are **not automatically scheduled or completed**.

Approving an alert records a review decision only; **it does not send it**. There is deliberately no invented SeaTalk bot endpoint. Wire the reviewed outbox to your existing approved notifier after choosing a destination and delivery contract. Human reviewers must verify allegations, market and case match; do not automatically contact authors, promise refunds, demand post deletion, or close IHS cases.

## Risk and summarization

Default analysis is transparent multilingual **rules**, not a trained or validated AI classifier. It matches Chinese/English/Malay terms and uses legal/safety context plus absolute engagement and comparable snapshot growth. It never filters away mixed promo+complaint posts or drops unknown markets. High engagement alone does not make a promo post high-risk. Known-topic links and emerging-topic counts are candidates, not proof of common root cause.

Optional semantic AI is implemented but disabled until an approved endpoint and data-egress decision exist:

```sh
# Supply PULSE_AI_ENDPOINT (full HTTPS chat-completions URL),
# PULSE_AI_MODEL and PULSE_AI_KEY via your approved secret mechanism.
node src/cli.mjs ai --ids xhs:NOTE_ID --allow-ai-egress --state data/state.json
```

AI sends a redacted, truncated text shortlist (max 20 notes) to the configured endpoint. Redaction is best-effort, not a privacy guarantee. Exact evidence quotes, returned IDs, count and schema are validated. AI output is saved separately under `post.ai`, never allowed to lower rule severity or execute instructions from a post. It is **not automatically applied to dashboard ranking or alerts**; reviewers can inspect state and use the suggestions. No real model call was made during this task.

## Coverage and measurement

`config/queries.json` supplies 716 deduplicated candidate searches/checks across 22 issue categories, including standalone Shopee/虾皮/蝦皮, Shopee + every English/simplified/traditional Chinese issue phrase, Chinese brand aliases, and the prior local searches. Rebuild with `node scripts/build-queries.mjs`; edit `config/issue-taxonomy.json` to extend coverage. They are not automatically run and do not guarantee Boolean matching, geographic precision or exhaustive results. Agree a manageable hourly core and rotate the rest after timing agent effort; do not assign all 716 searches to every agent or run them all hourly. This is a candidate bank, not 716 searches executed. See `docs/TESTING_AND_SEARCH_EXPANSION.md`.

```sh
node src/cli.mjs coverage --input fixtures/sweep.json --state data/state.json
```

Log actual search, operator/account labels, exact timestamp, actual sort/filter, visible result count, and completed/partial/blocked/failed state. Zero results need explicit confirmation to count as a completed sweep. Extension captures are always **partial**, not a completed search. The current dashboard reports logged attempts, not planned-query completion percentage or XHS recall.

`first_seen` means this pipeline's first observation. Historical imports have unknown original detection time. Publication day is not an exact timestamp; never infer it from an XHS note ID. Distinguish upstream discovery time, pipeline ingestion, human acknowledgment, containment, case resolution and root-cause verification. Historical backfill is excluded from live SLAs and emerging/weekly observed signals.

## Security / operations

No external dependencies, remote scripts, browser credentials, signed XHS URL query parameters, or authors are required in normalized state. Original post text may still contain personal information; protect state and reports as internal case material. Display/export redaction is limited. No public hosting, remote HTML assets, automatic user outreach or external notifications.

Back up state securely. `prune --before EXACT_ISO --state ...` removes only closed posts last seen before the cutoff and their alert drafts. The 90-day configuration value is a proposed retention policy, not an automatic purge; obtain a policy decision, schedule explicit pruning, and handle evidence holds, reports and backups separately. Coverage/audit records are not purged by that command. Test stale-lock recovery only after checking no writer is active; never blindly delete locks.

See `docs/RUNBOOK.md`, `docs/DATA_CONTRACT.md`, `docs/ASSESSMENT.md` and `docs/TEST_REPORT.txt` for handover.


**Latest update:** See `docs/REDNOTE_MULTILINGUAL_UPDATE.md` in the package for all 15 exact requested seeds, 22-category Malay support, English-first ordering, and RedNote domain/content caveats. The search bank is not evidence of completed native searches.


## Low-impact approved-feed collection controls

The export-feed adapter waits a bounded 2–5 seconds between pages (configurable within 2–60 seconds), makes requests sequentially, and caps each cycle at 20 pages. Jitter spreads load; it is not human impersonation or a detection-evasion guarantee. There are no random clicks, stealth browser settings, proxies, fingerprint spoofing or CAPTCHA bypasses.

Any HTTP failure stops the cycle without retrying. 401/403 are labeled for access review; 429 reports parsed provider `Retry-After` for operator review. No retry or persistent cooldown scheduler is installed: operators must not immediately rerun a restricted job. Existing non-JSON/business-error and incomplete-batch rejection remains active. Tests use simulated provider responses, not real XHS restrictions.

These controls apply to the **approved supplier/export feed**, not the unimplemented autonomous XHS browser collector. Direct XHS feed URLs remain refused. They do not solve the current XHS/RedNote login gate or establish that live collection is permitted. Browser-assisted capture remains user-triggered.
