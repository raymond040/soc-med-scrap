# soc-med-scrap — Social Media Complaint Monitoring Suite ("PULSE")

Automated **scan → triage → report → track** for Shopee-related complaints on social media, built for Regional CS / MY CS.
The first platform, **Xiaohongshu (XHS / RedNote)**, is a working pilot. The same framework is being extended to **Threads, X, TikTok and YouTube**.

> ⚠️ **Internal / confidential material.** This repo contains post text, operational records and internal context. See [Data & confidentiality](#data--confidentiality).

---

## Status at a glance (verified 2026-11-30)

| Platform | Status | Folder |
|---|---|---|
| XHS / RedNote | Pilot built and live-tested; **both schedules paused** | [`platforms/xhs`](platforms/xhs) |
| Threads | Built: browser lane (same method as XHS) + official-API lane; tested offline, **not yet run live** | [`platforms/threads`](platforms/threads) |
| X | Built: browser lane (XHS method); tested offline, **not yet run live** | [`platforms/x`](platforms/x) |
| TikTok | Built: browser lane (XHS method); tested offline, **not yet run live** | [`platforms/tiktok`](platforms/tiktok) |
| YouTube | Built: browser lane (XHS method); tested offline, **not yet run live** | [`platforms/youtube`](platforms/youtube) |

XHS facts to keep in mind:

- **Offline tests:** 7 suites, 170 assertions, all passing on Node 22 (92 core, 23 run-delta, 25 lean-hourly, 11 reconcile, 6 integrity, 6 browser-safety, 7 jitter). The same suites pass against `packages/core`.
- **Data:** latest live run reported **261** canonical posts; the snapshot in this repo has **232** and is older. The 261-post live state is *not* in this repo.
- **Code version:** the source here hashes to `722356c4…`; the last deployed release recorded `d83fdc07…`. The deployed code may differ — get the authoritative source before any production restore.
- **Collection:** 16 English seed searches, first 12 visible cards each, 30 s gap between navigations, stop on login/CAPTCHA/rate-limit. A 716-query multilingual bank (EN / MS / 简 / 繁, 22 issue categories) exists but is not run.

---

## Repo layout

```
.
├── README.md            ← you are here
├── packages/
│   └── core/            ← shared engine: identity, dedup, triage, reports, lifecycle (see its README)
├── platforms/
│   ├── threads/         ← Threads: browser lane (XHS method) + API lane, on packages/core
│   ├── x/ tiktok/ youtube/ ← browser lanes on packages/core (selectors in config/browser.json)
│   └── xhs/             ← XHS package (Node ≥18, zero dependencies); still self-contained, see below
│       ├── src/         ← core engine: normalise, dedup, triage, report
│       ├── scripts/     ← run lifecycle: lean-hourly, reconcile, safety gate, jitter
│       ├── config/      ← issue taxonomy, 716-query bank, triage policy
│       ├── extension/   ← user-triggered Chrome capture prototype
│       ├── tests/       ← 7 offline suites
│       └── docs/        ← runbook, data contract, capture, reconciliation, etc.
└── archive/             ← read-only history: full handoff bundle, run logs, old snapshots, original zips
```

Pre-cleanup tree is preserved at git tag `pre-cleanup-2026-11-30`.

---

## Run all platforms yourself (no AI)

See [`tools/pulse-runner/README.md`](tools/pulse-runner/README.md): a Chrome extension captures Threads, X, TikTok and YouTube at a fixed pace in your signed-in browser (run sizes: hourly ~3 min, core, sweep, exhaustive), then one command builds every dashboard, tracker, the combined workbook and the overall report. Everything in one document: [`docs/PULSE_core_reference.md`](docs/PULSE_core_reference.md).

## Quick start (offline, synthetic data)

```sh
cd platforms/xhs
for t in tests/*.mjs; do node "$t"; done          # run all 7 suites
node src/cli.mjs ingest --input fixtures/demo.json --state .local/state.json --out .local/report --mode live
open .local/report/dashboard.html                  # dashboard, tracker.csv, digest.md, issues.json
```

Live operation is described in [`platforms/xhs/docs/LEAN_HOURLY.md`](platforms/xhs/docs/LEAN_HOURLY.md) and [`RUNBOOK.md`](platforms/xhs/docs/RUNBOOK.md). Do **not** resume schedules without an explicit go-ahead — see [`GAPS_AND_NEXT_STEPS.md`](archive/xhs-handoff-2026-11-20/GAPS_AND_NEXT_STEPS.md).

---

## How the framework works

```
 COLLECT              NORMALISE / DEDUP        TRIAGE                 REPORT                  TRACK
 ─────────            ─────────────────        ──────                 ──────                  ─────
 browser capture  →   canonical ID           → multilingual rules  →  dashboard.html       →  owner / status
 (bounded, paced)     (xhs:<note-id>)          P0–P3 priority         tracker.csv              issue register
 sheet / feed /       one post across          needs-handling vs      digest.md                draft alerts
 inbox import         queries & days           no-CS vs review        daily + hourly views     (never auto-sent)
                      new / changed /          optional AI enrich     run delta: only new
                      unchanged delta          (off by default)       or changed = "fresh"
```

| Stage | Key files | What it guarantees |
|---|---|---|
| Collect | `scripts/lean-hourly.mjs`, `src/browser-extractor.mjs`, `scripts/browser-safety.mjs`, `scripts/start-jitter.mjs`, `src/feed.mjs`, `src/io.mjs` | Sequential, bounded capture; per-query checkpoint; persistent stop on restriction. No stealth, no credential handling. |
| Normalise & dedup | `src/core.mjs`, `src/capture-fields.mjs`, `src/run-delta.mjs` | One record per native post ID; observation history; likes/dates kept as "unknown" when not visible. |
| Triage | `src/core.mjs` (rules), `src/handling.mjs`, `config/issue-taxonomy.json`, `config/policy.json`, `src/ai.mjs` | Transparent rule suggestions, not a validated classifier. Policy thresholds are unapproved pilot defaults. |
| Report | `src/report.mjs`, `src/social-summary.mjs`, `src/presentation.mjs`, `scripts/reconcile.mjs` | Offline HTML + CSV; original text first, English below; daily reconciliation in MYT. |
| Track | `src/cli.mjs` (`update`, `issue`, `alerts`, `review-alert`), `src/issues.mjs` | Owner required to acknowledge; closure needs evidence; alerts are drafts only. |

---

## Expanding to Threads, X, TikTok, YouTube

### Recommendation: shared engine, independent per-platform collectors

Not one crawler for everything, and not four full copies. Analysis of the XHS code shows the platform-specific part is small and well contained:

| Platform-specific (rewrite per platform) | Platform-agnostic (reuse as-is) |
|---|---|
| URL → canonical ID (`core.mjs` lines 6–12) | Dedup, observation history, run delta |
| Page extractor / API client (`browser-extractor.mjs`) | Triage rules, handling, issue taxonomy |
| Direct-link rules (`source-links.mjs`, `safeNoteURL`) | Reports, dashboard, tracker, reconcile |
| Search queries & seed list | State locking, atomic writes, integrity checks |
| Safety profile (pacing, restriction signals) | Workflow: owners, alerts, issue register |
| Sheet adapter headers (`io.mjs`) | Translation cache, date/count normalisation |

Why this split:

- **Independent collectors** — each platform has different access (some offer official APIs, others only browser capture), different restriction behaviour and different session needs. If TikTok gets rate-limited, XHS keeps running. Separate state files and schedules per platform mean no shared lock contention.
- **Shared engine** — a triage-rule fix or report change lands once, not five times. Five copy-pasted forks of ~110 KB of code would drift within weeks.
- **One cross-platform view** — canonical IDs are already prefixed (`xhs:`), so `threads:`, `x:`, `tiktok:`, `yt:` slot in and a combined dashboard becomes a simple merge.

### Layout (core + Threads built 2026-11-30)

```
packages/core/
    src/platforms.mjs     ← one entry per platform: URL → ID, links, labels
    scripts/run-lifecycle.mjs ← preflight → begin → checkpoint → translation plan → finalize
platforms/<name>/
    src/                  ← API client or capture adapter + mapping to core records
    scripts/collect.mjs   ← the platform's cycle
    config/               ← queries, collector limits
    tests/
```

`packages/core` was extracted with no behaviour change: all 170 XHS assertions pass against it, and the historical 232-post state renders byte-identical reports. XHS keeps its own copy until its deployed source is recovered (hash mismatch above). X, TikTok and YouTube browser lanes are built on a shared lane factory (`packages/core/scripts/browser-lane.mjs`) and a config-driven read-only extractor (`src/card-extractor.mjs`); fixing a selector is a config change.

---

## Guardrails (carry over to every platform)

- Prefer official APIs. Where only browser capture exists, it stays user-authorised, bounded and visibly paced.

- No stealth, fingerprint spoofing, CAPTCHA solving, proxy/account rotation, hidden APIs or credential extraction.
- Stop and persist a block on login wall, CAPTCHA, rate limit or uncertain access. Never auto-clear it.
- Alerts are drafts. No automatic messages, case updates, Sheet writes or contact with post authors.
- Missing data stays "unknown", never zero. "New to repository" ≠ "newly published".
- One writer per state file. Never concatenate CSVs into a master; never reset the master.

---

## Data & confidentiality

The archive contains post text, internal names, scheduler/task IDs, internal Google Sheet IDs and full run transcripts. Signed XHS tokens were redacted, but no broader anonymisation was done.
**This repository should be private.** Removing files from the current tree does not remove them from git history.
Never commit `*-live/`, `data/`, `.local/`, `.env` or credentials — `.gitignore` blocks these.

---

## Reference material

| Need | Read |
|---|---|
| Full XHS history, decisions, failures, migration steps | [`archive/xhs-handoff-2026-11-20/MASTER_HANDOFF.md`](archive/xhs-handoff-2026-11-20/MASTER_HANDOFF.md) |
| Open gaps before any restart | [`GAPS_AND_NEXT_STEPS.md`](archive/xhs-handoff-2026-11-20/GAPS_AND_NEXT_STEPS.md) |
| All 716 candidate queries + taxonomy | [`QUERY_APPENDIX.md`](archive/xhs-handoff-2026-11-20/QUERY_APPENDIX.md) |
| ID team's multi-platform method (Threads, X, TikTok, FB, IG) vs MY | [`ID_MY_Methodology_and_Framework_Review.md`](archive/xhs-handoff-2026-11-20/assessments/id-social-review/ID_MY_Methodology_and_Framework_Review.md) |
| Original MY assessment & testing reports | [`archive/xhs-handoff-2026-11-20/assessments/`](archive/xhs-handoff-2026-11-20/assessments) |
| Exact paused scheduler prompts | [`archive/xhs-handoff-2026-11-20/schedulers/`](archive/xhs-handoff-2026-11-20/schedulers) |
| What's in the archive and what was removed | [`archive/README.md`](archive/README.md) |
