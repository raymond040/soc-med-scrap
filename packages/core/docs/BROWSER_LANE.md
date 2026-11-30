# Browser lane — the XHS operating model for any platform

Used by `platforms/x`, `platforms/tiktok`, `platforms/youtube` (Threads has its own copy in `platforms/threads/docs`).

A browser agent (e.g. a scheduled Claude task with a browser tool) uses a session a person signed into manually and reads the first 12 visible search results per query. Everything after capture — dedup, triage, reports — is shared deterministic code.

It reduces load and stops when the platform pushes back. It does **not** imitate a human or hide automation: no random clicks, scrolling, mouse movement, stealth browser settings, CAPTCHA solving, or account/IP rotation.

## Each cycle (run inside `platforms/<name>`)

1. `node scripts/browser-lane.mjs preflight` — integrity check, backup, gate check; full tests only after code changes.
2. `node scripts/browser-lane.mjs begin` — 0–10 min start spread, master snapshot; prints the queries and search URLs.
3. For EACH query, in order:
   - `node scripts/browser-lane.mjs pace` (fixed 30 s gap), then navigate once to the printed URL in the signed-in tab.
   - Fresh snapshot; wait until loading has finished. No scrolling, no opening items.
   - Run the expression from `node scripts/browser-lane.mjs extractor` (read-only, return by value). Check it against the snapshot: `container_mode` should be `seed`; `link_climb` means the card selector no longer matches.
   - Save `{query, observed_at, publication_browser_offset_minutes, cards}` as JSON; add `status:"partial"|"failed"` plus a short reason when anything is missing or uncertain; `zero_results_confirmed:true` only when the page explicitly says no results.
   - `node scripts/browser-lane.mjs checkpoint <file>`.
4. Login wall, CAPTCHA, "try again later", suspicious-activity notice or anything uncertain: `node scripts/browser-lane.mjs block <login_required|captcha|rate_limit|access_restricted|uncertain_access>`, checkpoint that query as `blocked`, leave the rest pending and **stop**. A person reviews the account before clearing `control/browser-safety.json`.
5. `node scripts/browser-lane.mjs translation-plan`; translate only those strings into `[{source_text_hash,text}]`.
6. `node scripts/browser-lane.mjs finalize <translations.json>`; report capture health and only new/changed items.

Outputs: `platforms/<name>-live/` (git-ignored) — `running/dashboard.html`, `running/tracker.csv`, `daily/<day>/`, `runs/<run-id>.md`.

## First supervised run checklist

Every selector and search URL in `config/browser.json` was written from the publicly known page structure and tested on a synthetic page only. On the first run confirm: the URL opens the intended tab/sort; `container_mode` is `seed`; text is the post/caption/title only; dates and likes read correctly (English UI). Fix selectors in `config/browser.json`, never captured data.

## Account risk

These platforms' terms restrict automated collection without permission. Bounded, visibly paced reading lowers load; it does not make the activity permitted or undetectable. Use dedicated team accounts, not personal or official brand accounts, and get CS/Legal sign-off as for XHS. X and TikTok in particular restrict automated access aggressively, so expect blocks; the gate will stop the lane when that happens.
