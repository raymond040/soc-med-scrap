# Pilot runbook and operating decisions

## Proposed two-speed service — validate with MY CS / SM / PR

**Fast lane:** retain current hourly human discovery checks and owned-account notification review. Ingest existing scraper output on an agreed cadence. Review P0/P1 suggestions promptly; no minimum likes required for potential legal/safety allegations. Verify the post and market; preserve evidence; match to an internal case through approved staff tools; assign containment. The example 15-minute P0 and 60-minute P1 targets in configuration are proposals, not official SLAs.

**Improvement lane:** weekly PULSE review of known versus emerging observed topics. Group candidate duplicates cautiously: a shared keyword is not proof of a shared defect. Assign a functional root-cause owner, separate immediate mitigation from permanent fix, agree an ETA, and verify outcome at 4 and 8 weeks. A refund or post deletion is not proof of a systemic fix.

## Suggested ownership — not an assignment of people

| Responsibility | Proposed accountable role |
|---|---|
| Risk acceptance / pilot sponsorship | MY CS cluster lead (Jin Shaun in supplied chat) |
| Local discovery / search matrix / sentinel log | Named CCS duty PIC + Hafiz/SM counterpart, subject to confirmation |
| Existing scraper implementation / job logs / export contract | Chin Hao / Ming Szhe or their nominated engineer; exact role unconfirmed |
| Regional taxonomy / tracker / PULSE reviews | Regional CS |
| High-risk external narrative / regulator handling | MY PR / Legal with CS duty lead |
| Permanent fix | Relevant RR / SPX / Product / Seller Ops owner |
| Runtime, permissions, evidence retention | Named technical service owner + approved security/privacy reviewers |

Do not create a 24/7 service commitment without agreed staffing. The source's “16 rotating CCS HC” is not evidence of 16 dedicated monitoring FTEs. Query count alone is not a staffing estimate.

## Before live activation

1. Confirm upstream collection rights, source job owner, schedule, keywords, lookback, pagination, dedup, content/metric refresh, OCR/comment coverage, failures and spend. Obtain a few labeled run logs and actual input/output examples; do not infer automation from spreadsheet rows.
2. Choose an approved runner with durable storage, GWS read access, backups, one writer and monitoring. Run baseline once. Verify subsequent unchanged cycles produce no fresh alerts/SLAs. Put the state file outside the code/release directory and protect it.
3. Validate market routing and the source severity taxonomy. The uploaded report calls its case “P2 – High (confirm rating)” whereas this code's sample P1 denotes legal/urgent review. These are different proposed taxonomies, not a reclassification of the original incident.
4. Name actual duty owners and backup, approve response targets, and choose the alert destination. Test draft payload with an approved notifier in a test destination. No notifier is implemented or sent by this package; never equate “approved” with “delivered”.
5. For AI, approve destination, retention and permitted data before enabling egress. Keep rules as a fallback. A model output is not verified case truth.
6. For browser capture, validate extension permissions and selectors on an authorized session. Document sample screenshots and expected results. Do not overcome challenges by bypass techniques.

## Acceptance pilot — proposed, not accomplished here

Use a bounded 7–14 day side-by-side pilot. Assemble at least a useful mix of known high-risk posts and low-risk controls across Chinese/English/Malay, low engagement, Chinese brand aliases, image-heavy complaints, legal/tribunal mentions, mixed affiliate+complaint text and non-MY content. Explicitly include the real Forrest/Dyson hair-dryer post, with a verified URL and evidence bundle. The current corpus does not establish that exact post was captured.

Measure these separately:

- **Discovery sentinel hit rate:** known eligible sentinel posts found / known eligible sentinel posts searched for, within a defined window and account/search matrix. This is not full-XHS recall.
- **Planned-search completion:** completed required query/account/time slots / planned required slots. The provided dashboard only counts logs, so calculate this externally against the agreed schedule until a scheduler/assignment store is added.
- **Triage precision:** human-confirmed high-risk among reviewed flagged notes. Include false-positive reasons, especially rhetorical language, general education, old/resolved cases and quoted third-party text.
- **Triage miss rate on reviewed sample:** manually found high-risk notes not flagged / manually labeled high-risk notes in that sample. Review low-priority notes too, not only flagged ones.
- **Timeliness:** first pipeline observation→triage→acknowledgment→containment; publication→observation only when exact times exist. Do not backfill missing timestamps or infer them from post IDs.
- **Closure and recurrence:** named owner, ETA, evidence, fix deployment, comparable query coverage and outcome checks at 4/8 weeks. Compare like-for-like windows; a scrape outage or changed search surface can look like an improvement.
- **Operations:** blocked/partial sweeps, stale upstream output, failed jobs, duplicate-alert rate, daily review time and cost. Healthy downstream imports do not prove healthy upstream collection.

No numeric precision/recall promise is justified before labeling. Treat the memo's end-2027 goals as proposed business outcomes, not software guarantees or pilot test results.

## Incidents and recovery

| Symptom | Action |
|---|---|
| Google read fails | Diagnose managed OAuth/scope/resource access. Do not switch to scraping Google web UI or copy cookies. Last state remains available. |
| State lock exists | Check active writers and last successful commit. Only remove a stale lock after proving no active writer. Back up first. |
| Malformed row or unexpected HTML/API error | Fix input/contract. The batch is not committed. Do not silently discard bad rows. |
| State committed but report failed | Run `report` against the saved state; do not assume ingestion failed or replay a send. |
| XHS capture sees zero cards | Log blocked/partial, inspect manually; use selected text if permitted. Do not call it zero complaints. |
| New risk found in historical corpus | Human review as a backlog; never fabricate historical detection times or flood a live alert channel. |
| Feed page cap reached | Narrow the scope or implement a provider-specific contract. No partial result is accepted. |
| AI failure/unsupported evidence | Retain rules and manual review. No automatic model retry; external request may already have been processed. |
| External notifier timeout | That adapter is outside this pilot. Reconcile its sent-state/idempotency ledger before retrying. |
| Disk/data growth | Back up; explicitly prune closed, old records in line with retention/holds. Protect and remove report/export copies too. |

## Ongoing maintenance

Review queries weekly, maintain a regression set for misses and false positives, version policy changes, and inspect live selectors before changing them. Maintain original approved evidence separately: state keeps only current text and limited snapshot/revision fingerprints. Backups and audit logs need their own access and retention controls.
