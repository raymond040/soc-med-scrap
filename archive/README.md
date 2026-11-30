# Archive — read-only provenance, do not run

Everything here is historical evidence from the XHS (Xiaohongshu / RedNote) pilot, kept so nothing is lost.
**Nothing in this folder is the working code.** Working code lives in [`/platforms`](../platforms).

| Path | What it is |
|---|---|
| `xhs-handoff-2026-11-20/` | The full portable handoff bundle (276 files), extracted byte-exact from the original zip. Start with `START_HERE.md` → `MASTER_HANDOFF.md`. Verify with `python tools/verify_bundle.py .` from inside it (275/275 hashes pass as of 2026-11-30). |
| `xhs-handoff-2026-11-20/assessments/` | Original MY XHS assessment, testing report, RedNote multilingual update, and the **ID ↔ MY multi-platform methodology review** (useful for the Threads / X / TikTok / YouTube expansion). |
| `xhs-handoff-2026-11-20/history/` | Exported scheduled-run conversation logs and extracted tool calls (signed tokens redacted). |
| `xhs-handoff-2026-11-20/historical-local-state/` | 232-post local snapshot, dashboards, trackers. **Older than the latest live run (261 posts) — never restore over live data.** |
| `xhs-handoff-2026-11-20/historical-packages/`, `archival-installers/` | Older recovery packages and migration installers. Provenance only; never autorun. |
| `original-zips/` | The three zips exactly as uploaded, plus the handoff zip's verification record (sha256 `7b4c4775…`). |

## What was removed during the 2026-11-30 cleanup

These were exact duplicates (verified with `diff -rq` / `cmp`) of content that is still in this folder:
`MY_XHS_Complete_Portable_Handoff/` (second copy of the bundle), `MY_XHS_Complete_Handoff_SINGLE.md` (18 MB single-file re-packaging of the same 276 files), and root-level `xhs-live/`, `xhs-review/`, `xhs-search-expanded/`, `id-social-review/`, `session-history/` and three assessment `.md` files.

The complete pre-cleanup tree is preserved at git tag **`pre-cleanup-2026-11-30`**:
`git checkout pre-cleanup-2026-11-30`
