# Browser pilot load and access controls

These controls reduce traffic and stop retries. They do not disguise automation, establish permission to collect, or guarantee that an account will not be restricted.

Before browser access:
```
node /workspace/output/xhs-pulse/scripts/browser-safety.mjs status
```
If nonzero/paused, do not navigate. Before every search navigation, await:
```
node /workspace/output/xhs-pulse/scripts/browser-safety.mjs pace
```
This reserves navigation time under a lock and enforces a fixed 30-second minimum gap. Sequential collection only; no parallel or overlapping collectors. Do not add random clicks, stealth or bypasses. Gate errors stop collection.

On login, CAPTCHA, rate limiting, access restrictions or uncertain restriction:
```
node /workspace/output/xhs-pulse/scripts/browser-safety.mjs block /workspace/output/xhs-live/control/browser-safety.json captcha
```
Allowed categories: login_required, captcha, rate_limit, access_restricted, uncertain_access. Do not store credentials or raw restriction-page content. Pause hourly task `1f1e48b2-549d-69e0-84ec-0dc4bacf73c9` via scheduled_tasks and report the reason. The file persists across runs and has no automatic resume command. Human review is required; never silently remove it or retry the next hour. Show the existing browser tab only when manual login intervention is needed, following the browser handoff rules.

The scheduled agent is required to call this gate; it is not a browser-wide network interceptor. Other/manual browser activity is not controlled. Existing scope remains 16 English queries, first 12 sections per query, one cycle/hour for the finite pilot. No extra detail fan-out or social actions.

Local tests: `node tests/browser-safety.mjs`. They are not a live restriction/detection test.

## Bounded hourly start jitter — 20 November 2026
The hourly task now instructs the runner to execute `node scripts/start-jitter.mjs RUN_ID` after prerequisite and backup checks and before any browser navigation, using a stable per-cycle ID. Use a Bash timeout of at least 660000 ms. It selects a uniform integer delay from 0–600000 ms (0–10 minutes), saves the target start, waits, and checks the access gate before and after the wait. Resume with the SAME run ID to avoid redrawing. An error blocks navigation. Record returned timing in the cycle ledger. Do not invoke the script just to test the live account; `node tests/start-jitter.mjs` tests it locally with an injected clock and no website access.

This is a runtime delay, not a randomized RRULE, and actual intervals can vary. All 16 queries retain the same first-12-section limit and minimum 30-second inter-query gap. No fake clicks, restriction bypass, or account-safety guarantee. The daily reconciliation time is unchanged. The hourly task remains paused pending shared Folder repair and a successful scheduled execution test.
