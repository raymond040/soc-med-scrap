# Hourly, daily and running repository

The canonical master is `/workspace/output/xhs-live/state.json`. Never concatenate hourly CSV files to build a master tracker. Native note ID is the deduplication key across XHS/RedNote domains and URL forms; unresolved short links remain flagged and are not silently matched by title. Distinct native IDs are separate post evidence even if their titles or topics match. One incident may involve multiple posts; grouping by topic is not verified case linkage.

Command (Node, no extra dependencies):

```
node /workspace/output/xhs-pulse/scripts/reconcile.mjs --state /workspace/output/xhs-live/state.json --out /workspace/output/xhs-live --archive-hourly
```

Default day is today's Malaysia calendar date (UTC+8). Explicit previous-day reconciliation uses `--day YYYY-MM-DD`. An exclusive state lock protects the read; the command does not write the master state. Never remove an active lock to force it.

Outputs:
- `running/dashboard.html`, `running/tracker.csv`: latest cumulative deduplicated corpus; tracker adds last observed time and retained timestamp count.
- `running/repository.json`: post evidence, workflow and separate functional issue register from the master snapshot. Internal data, not public hosting.
- `daily/YYYY-MM-DD/dashboard.html`, `tracker.csv`: distinct posts with retained evidence of being seen on that MYT date, with current known details.
- `daily/YYYY-MM-DD/reconciliation.json` and `.csv`: new-to-repository versus previously known posts observed again. New-to-repository is not newly published. Current day remains provisional.
- `hourly/<generation-UTC>/`: cumulative point-in-time report archive generated only when `--archive-hourly` is used. It is not a list of only that hour's new posts; see per-run collection ledgers for discovery counts.

Daily membership uses first_seen, last_seen and retained observations. The existing master bounds observation history to 168 snapshots/post and ingestion history to 1000 batches; this command does not restore history already lost. Retained timestamp count is not a guaranteed lifetime sightings count. Details/workflow in a daily regeneration reflect report-generation state, not a reconstruction of midnight. Daily files can be regenerated when late evidence arrives; hourly archives retain prior generated views. No deletion, closure, automatic incident merging, new platform search or external send is performed by reconciliation.

Hourly collection retains its original 24-run pilot limit. Daily reporting runs at 00:15 MYT starting 21 November 2026 and does not extend the collection pilot. Stale collection must be reported prominently, not described as a fresh scan or absence of complaints.

Tests: `node tests/reconcile.mjs` plus `node tests/run.mjs`. Tests validate local reconciliation, not platform recall or unattended browser reliability.
