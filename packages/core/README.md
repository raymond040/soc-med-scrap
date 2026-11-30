# packages/core — shared PULSE engine

The platform-agnostic engine every collector uses: canonical identity, dedup, observation history, rule triage, run delta, reports, daily reconciliation, integrity checks, access gate and workflow.

It was extracted from the XHS package (`platforms/xhs`) with **no behaviour change**, verified two ways (2026-11-30):

- All 7 XHS suites (170 assertions) pass against core.
- Golden test: the historical 232-post XHS state and the demo fixture produce **byte-identical** dashboards, trackers, digests and reconciliation from `platforms/xhs` and from core.

## What changed vs `platforms/xhs`

| File | Change |
|---|---|
| `src/platforms.mjs` (new) | Platform registry: URL → canonical ID, source links, report labels. XHS logic moved here verbatim; Threads added. |
| `src/core.mjs` | `canonical()` delegates to the registry. |
| `src/source-links.mjs`, `src/report.mjs`, `src/social-summary.mjs`, `scripts/reconcile.mjs`, `scripts/pilot-health.mjs` | Branding and labels come from the platform (default XHS). |
| `src/presentation.mjs` | Exact timestamps from an official API (`publication_basis: platform_api_timestamp`) display as exact MYT times. XHS labels untouched. |
| `scripts/run-lifecycle.mjs` (new) | The XHS `lean-hourly-1` lifecycle made generic via a profile (queries, card cap, observation mapping, tests). |
| `scripts/lean-hourly.mjs` | Now a thin XHS profile over `run-lifecycle.mjs`; same exports. |
| `scripts/browser-safety.mjs` | Adds `blockGate()` so API collectors persist stops the same way. |

## Why XHS still has its own copy

`platforms/xhs` is left untouched on purpose: its deployed release hash (`d83fdc07…`) doesn't match the code in this repo (`722356c4…`). Once the authoritative XHS source is recovered and diffed, XHS should switch to this core and its private copy can be removed.

XHS fixtures, extension and tests live here for now because they are the regression proof for the engine.

## Adding a platform

1. Add an entry to `src/platforms.mjs` (`resolve`, `links`, labels).
2. Create `platforms/<name>/` with a collector, a lifecycle profile (see `platforms/threads/scripts/lifecycle.mjs`) and tests.
3. Run the core suites and the new platform's tests.
