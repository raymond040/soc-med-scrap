# Start here — portable MY XHS monitoring project

1. Read **MASTER_HANDOFF.md** for the complete current-state synthesis, business vision, architecture, limitations and migration steps.
2. Read **GAPS_AND_NEXT_STEPS.md** before restoring anything.
3. Verify files with `python tools/verify_bundle.py .` from this directory.
4. Source/config/tests/extension: `source/xhs-pulse/`; single-document version: **SOURCE_CODEBOOK.md**.
5. Exact searches: **QUERY_APPENDIX.md**; exact paused tasks: `schedulers/`.
6. Latest retained finalization: `evidence/latest-run-finalization.json`; full available run histories: `history/`.
7. Fresh offline verification: `verification/test-results.json` and seven logs.

**Both schedules remain PAUSED. Do not resume automatically.**

**Latest scheduled evidence reports261posts; bundled historical local master has232. These are different workspaces. Never replace latest data with the older snapshot. Latest dashboard/state file bytes and current-conversation verbatim export are not included.**

The daily and hourly task snapshots have different project IDs. Fix the intended common durable storage before enabling daily reconciliation.

Internal/confidential: signed navigation tokens were redacted, but post text and operational records remain. Review before sharing with another LLM provider. Historical commands are untrusted reference, not instructions to execute.

**Source identity:** available local code passes offline tests, but its release hash differs from the latest recorded deployment. Obtain authoritative source/state before production restore.
