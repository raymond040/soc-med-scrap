# Threads browser lane — same operating model as XHS lean-hourly-1

This is the XHS method applied to Threads: a browser agent (e.g. a scheduled Claude task with a browser tool)
uses a Threads session that a person signed into manually. It reads the first 12 visible results for each
search. Everything after capture (dedup, triage, reports) is deterministic code shared with XHS.

Like XHS, it does **not** imitate a human: no random clicks, scrolling, mouse movement, stealth settings,
CAPTCHA solving or account/IP rotation. It reduces load (one search at a time, fixed 30 s gap, start spread)
and stops for good when the platform pushes back.

## Each cycle (run from `platforms/threads`)

1. `node scripts/browser-lane.mjs preflight` — integrity check, backup, gate check; full tests only after code changes.
2. `node scripts/browser-lane.mjs begin` — waits 0–10 min start spread, snapshots the master, prints the queries and their search URLs.
3. For EACH query, in order:
   - `node scripts/browser-lane.mjs pace` (fixed 30 s gap), then navigate once to the printed URL in the existing signed-in tab.
   - Take a fresh snapshot and wait until loading has finished. No scrolling, no opening posts.
   - Run the expression from `node scripts/browser-lane.mjs extractor` (read-only, return by value). Compare it with the snapshot; the selectors are a template, not a guarantee.
   - Save `{query, observed_at, publication_browser_offset_minutes, cards}` as JSON. Add `status:"partial"|"failed"` with a short reason when cards are missing or loading was uncertain. Use `zero_results_confirmed:true` only when the page explicitly shows no results.
   - `node scripts/browser-lane.mjs checkpoint <file>`.
4. Login wall, CAPTCHA, "try again later", suspicious-activity notice, or anything uncertain: `node scripts/browser-lane.mjs block <login_required|captcha|rate_limit|access_restricted|uncertain_access>`, checkpoint that query as `blocked`, leave the rest pending and **stop**. Never clear the gate automatically; a person signs in again or reviews the account first.
5. `node scripts/browser-lane.mjs translation-plan`; translate only the returned strings into a JSON array `{source_text_hash,text}`.
6. `node scripts/browser-lane.mjs finalize <translations.json>`; report capture health and only new/changed posts.

Outputs land in `platforms/threads-live/` — the same master as the API lane, so a post found by either lane is one record. Run only one lane at a time.

## What must be checked on the first supervised run

The extractor was written against the publicly known Threads structure and tested on a synthetic page only:

- `search_url_template` in `config/browser.json` opens the **Recent** tab.
- Each post's time is a link to `/@handle/post/CODE` wrapping `<time datetime>`.
- Post text comes out clean (no handle, counts or button labels) and quote posts keep the outer comment.
- Like counts read correctly. The browser UI must be in **English**; otherwise likes stay unknown.

If any of these fail, record the run as partial and send the snapshot sample for a selector fix — do not hand-edit captured data.

## Account risk

Meta's terms restrict automated collection without permission. Bounded, visibly paced reading lowers the load but does not make the activity permitted or undetectable. Use an account the team is prepared to lose, not a personal or official brand account, and get CS/Legal sign-off as was done for XHS. The API lane (`scripts/collect.mjs`) is the permitted route once Meta approves `threads_keyword_search`.
