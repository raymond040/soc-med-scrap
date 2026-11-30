# Multi-platform run report

`finalize-all.mjs` finalizes the open A/B run for Threads, X, TikTok and YouTube and exports per-platform
dashboard.html, tracker.csv, digest.md, run-summary.md plus run-posts.json / run-queries.json.
`build_report.py` combines them into PULSE_tracker.xlsx (Summary, A-B Scorecard, All Posts, Searches; formulas)
and PULSE_report.html.

Rehearsed 2026-11-30 on copies of the live runs: full run (synthetic fill), and a bad day (blocked platform,
pending searches). All files generated in both; xlsx recalculated with 0 formula errors. `--fill-synthetic` is
for rehearsal copies only. Paths assume the chat sandbox layout (/home/claude/<platform>-live).
