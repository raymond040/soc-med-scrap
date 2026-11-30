# YouTube PULSE

YouTube browser lane for the PULSE suite — the same operating model as XHS: a browser agent uses a session a person signed into, reads the first 12 visible search results per query, fixed 30 s gap, stops on any restriction. Dedup, triage and reports come from [`packages/core`](../../packages/core).

**Status (2026-11-30):** built and tested offline on a synthetic page (7 tests + 170 core assertions). **Not yet run against live YouTube.**

- **Captures:** Title + description snippet, relative date ("3 days ago"). Sorted by upload date.
- **Limits:** Likes are not shown in search results (stay unknown). Many complaints sit in comments, which are not captured. YouTube also has an easy official API if you later want a sanctioned route.
- **Queries:** `config/queries.json` — 16 unvalidated MY starter seeds (EN/MS/ZH), same as Threads.
- **Selectors & search URL:** `config/browser.json` — unverified until the first supervised run.

## Run

Follow [`packages/core/docs/BROWSER_LANE.md`](../../packages/core/docs/BROWSER_LANE.md), or give a scheduled browser agent [`schedulers/hourly-browser.prompt.txt`](schedulers/hourly-browser.prompt.txt).

```sh
cd platforms/youtube
node scripts/browser-lane.mjs preflight
node scripts/browser-lane.mjs begin        # prints queries + search URLs
node scripts/browser-lane.mjs extractor    # read-only DOM expression for the browser tool
node tests/run.mjs                         # offline tests
```

Outputs: `platforms/youtube-live/` (git-ignored; override with `YOUTUBE_PULSE_ROOT`). Dashboard title: YOUTUBE PULSE.

No random clicks, scrolling, stealth or identity rotation. Use a dedicated team account and get CS/Legal sign-off.
