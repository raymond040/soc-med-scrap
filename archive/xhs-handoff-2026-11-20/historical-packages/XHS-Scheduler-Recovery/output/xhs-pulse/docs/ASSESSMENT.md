# XHS monitoring: current capability, alignment, gaps and working automation

**Prepared for Raymond / Regional CS · 17 November 2026 · Internal working assessment**

## Executive conclusion

**The direction is aligned: improve the existing local collection and turn captured posts into prioritized, owned action rather than wait for a full XHS–IHS integration. But this is not just a summarization problem. There are two separate gaps: discovery coverage and follow-through.** The supplied incident illustrates both a missed public post and an underlying returns/logistics/communication failure. Automating triage cannot recover a post never collected; building an official-account interaction connector would not, by itself, provide an exhaustive keyword/hashtag feed. [1](https://docs.google.com/document/d/1IcJi-YW4OZPiAdgFmTrovaZaTdNBe_x-rcIzr1knF3M/edit?tab=t.tp66hz5qc0ee) [3](#s3-incident-report)

**A working downstream pilot has now been developed and tested**, including a repeatable connector to the existing Google Sheet. It is not a newly validated autonomous XHS scraper. The browser-assisted collection extension is provided as an optional, unverified live adapter; current XHS search visibility and permitted access remain deployment constraints.

## 1. What is actually happening today?

| Layer | Evidence-supported current capability | Boundary / confidence |
|---|---|---|
| Manual discovery | Hourly keyword/filter sweeps; local team reports issue-led expansion after the miss. Live document describes 16 rotating CCS HC, 24/7. | Team/document evidence, not observed execution logs. Not 16 dedicated FTEs. |
| Search limitations | CS and SM both missed the hair-dryer post. Team reports more promotional/affiliate results and account-to-account variation. | A credible operational explanation, not independent proof of a platform-wide algorithm change. |
| Owned-account tags | Hafiz confirms XHS tags notify the official Malaysia account. | Notification in the native account is not evidence of IHS ingestion, guaranteed receipt, or an acknowledgment SLA. |
| Existing XHS output | **705 populated records, 705 distinct note IDs**, with original text, English translation, engagement and topic fields. | Verified in the live sheet and uploaded workbook. Existence of output does not establish how/when it was collected. |
| Facebook output | Current sheet has post/comment-level data, sentiment, confidence and QC/action fields. | Small header/sample review, not an exhaustive audit of FB coverage or production health. |
| Play Store output | Review text, topic, sentiment, confidence and QC fields. A displayed update timestamp is present. | Output evidence, not proof of all-app/all-review completeness. |
| TikTok | A tab explicitly named `TT Hourly Result (WIP)` contains historical post/comment samples. | Do not interpret a WIP tab as a currently healthy production job. |
| Instagram / Threads | IHS and manual-handling details differ by platform; expansion is discussed in the chat. | No evidence from the reviewed scraper samples of a live, general-public Instagram/Threads collection feed. |
| Integration | Existing IHS handling centers on supported owned-account interactions and app reviews; keyword/hashtag-only discovery is a separate gap/request. | Do not conflate “more channels” with “all public mentions.” |
| Existing tooling | Workbook references an Apify budget, SMART and Wingman, plus envisioned notification flows. | These notes do not prove the XHS job uses Apify, nor establish current job code, cost, runtime, or delivery. |

Sources: linked live document; supplied chat; live spreadsheet ranges and workbook design tabs. [1](https://docs.google.com/document/d/1IcJi-YW4OZPiAdgFmTrovaZaTdNBe_x-rcIzr1knF3M/edit?tab=t.tp66hz5qc0ee) [2](https://docs.google.com/spreadsheets/d/1WV_YMn9vCTD8OQiUJxZ4W-Knh_52hmQc5qg6FCm8puM/edit) [5](#s5-workbook)

### XHS tracker: precise data-quality findings

The reviewed live range was `'XHS Output'!A1:M724`. It returned a header and 705 populated data rows; trailing allocated rows are not records. The export includes older and current content and non-MY references, so **705 is neither a daily case volume nor 705 confirmed Malaysia complaints**. [2](https://docs.google.com/spreadsheets/d/1WV_YMn9vCTD8OQiUJxZ4W-Knh_52hmQc5qg6FCm8puM/edit)

| Field / control | Observed completeness |
|---|---:|
| Original post text | 705 / 705 |
| English translation | 705 / 705 |
| Note URL / unique note IDs | 705 / 705 |
| Likes populated, including zero | 705 / 705 |
| Comment count populated | 703 / 705 |
| Publication date field populated | 626 / 705; 79 missing |
| Audience / L1 / L2 labels populated | 705 / 705 |
| `Others` L1 and L2 | 190 / 705 each; 27.0% |
| Action field populated | **8 / 705**; 697 blank |
| Remarks populated | 1 / 705 |
| Original detection timestamp | No dedicated column |
| Risk priority / assigned PIC / acknowledgment / SLA / closure evidence | No dedicated columns |
| Search query actually run / account / sweep completion / job health | Not established by this tab |
| Comment bodies / shares / views / reach | Not provided by the XHS tab schema |

The eight actions are six NFA variants plus two non-MY NFA entries. Blank actions **do not prove no one acted**—work may happen elsewhere—but this tracker cannot demonstrate a closed loop. The presence of translations and `[Image text]` inside some imported content does not prove an automated translator/OCR step or its accuracy. [2](https://docs.google.com/spreadsheets/d/1WV_YMn9vCTD8OQiUJxZ4W-Knh_52hmQc5qg6FCm8puM/edit) [5](#s5-workbook)

### What must not be inferred

- The “fewer than ~30 cases/month” discussion and the 705-post corpus measure different units, scopes and time windows. Neither establishes total missed demand or low risk. The draft/source versions themselves differ on regional versus market scope. [1](https://docs.google.com/document/d/1IcJi-YW4OZPiAdgFmTrovaZaTdNBe_x-rcIzr1knF3M/edit?tab=t.tp66hz5qc0ee)
- A scrape can contain structured data without running reliably, hourly, or autonomously. No existing scraper source code, scheduler definition, job logs or current API contract was supplied/verified.
- A healthy downstream import does not prove the upstream scraper is healthy, current or exhaustive.
- Generic “AI scanning” cannot read a blocked/private/image-only surface without a supported input path. Do not operationalize the draft memo's broad platform percentages or “full API coverage” labels as independently verified engineering facts. [4](#s4-pulse-memo)

## 2. Are local intent and the regional vision aligned?

**Yes on the outcome, partly on the operating model.** Local CS wants viral/high-risk posts captured; Regional CS wants scalable discovery, risk identification, actionable synthesis and functional resolution. The draft PULSE memo supplies the governance loop. The bridge is to keep a fast risk lane and a slower recurring-issue improvement lane. [4](#s4-pulse-memo)

| Alignment point | Recommended interpretation |
|---|---|
| Do not wait for IHS integration | Agreed. Treat IHS as a downstream system of record when a human verifies a match; keep discovery independent. |
| Capture high risk, not only viral | Legal, safety/privacy and severe unresolved cases must not need a like-count threshold to qualify for review. |
| Improve searches | Agreed, but measure which searches actually ran and whether known sentinels surfaced. Broader prompts do not make ranking exhaustive. |
| Automate analysis | Agreed for triage and summarization. Preserve source evidence and uncertainty; do not let generated summaries become case truth. |
| Weekly PULSE | Appropriate for recurring topics and permanent fixes; **not a replacement for hourly discovery and prompt high-risk review**. |
| “We have a fix problem, not a search problem” | Too categorical for XHS. The incident supports both a search-surface gap and a fix/communication gap. |
| Closed loop | A resolved refund, a withdrawal, or a deleted post is not evidence that duplicate AWBs, weak evidence preservation, or communication failures are permanently fixed. |

These are recommendations, not agreed policy or proof the group has accepted the proposed workflow.

## 3. What the Forrest / Dyson case should change

The latest reviewed account describes a duplicate-AWB/drop-off error, wrong parcel reaching warehouse, refund rejection, later supporting evidence, refund action, and the buyer's perception of unresolved handling. Early versions have unresolved hypotheses and conflicting approval/notification/payment dates. Those dates must be verified against authoritative case/payment records before any customer-facing assertion. [1](https://docs.google.com/document/d/1IcJi-YW4OZPiAdgFmTrovaZaTdNBe_x-rcIzr1knF3M/edit) [3](#s3-incident-report)

For automation, retain three distinct facts:

1. **What the post alleges:** e.g., wrong item/refund refusal, regulator/tribunal escalation, and difficult communication.
2. **What internal records verify:** an approved refund is not necessarily a completed payment or a clearly received notification; those are separate timestamps.
3. **What remains open:** root cause, evidence gaps, customer acknowledgment, functional fix and outcome checks.

The exact missed hair-dryer post was **not established as captured** in the 705-note export. A cached-text shortlist found five Dyson/hair-dryer-related candidates, including a different **V8 Cyclone** refund complaint; that is not the Forrest hair-dryer incident. The regression fixture models the incident pattern and correctly suggests urgent legal review, but **this is not evidence that new collection would have found the original post**.

## 4. Priority gaps and practical next steps

| Priority | Gap | What to do now | What still needs validation |
|---|---|---|---|
| 1 | Unknown discovery coverage | Keep hourly sweeps; use multilingual brand + issue + local/regulator terms; include owned tags; retain a labeled sentinel set. | Actual source job, query semantics, sort/lookback/account effects, authorized collection rights. |
| 1 | No auditable high-risk queue | Normalize/dedup; rule-based risk floor; human review; evidence; duty owner; prompt escalation. | Local severity mapping, precision/miss sample, named PICs and approved response targets. |
| 1 | Limited follow-up visibility | Add owner, case link, acknowledgment, containment, due time and closure evidence. | Whether existing actions are in a separate tracker; avoid duplicating workflows. |
| 2 | Mixed MY / non-MY / uncertain context | Retain and flag market uncertainty; confirm handoff rather than silently discard. | Market taxonomy, authoritative identity matching and regional routing. |
| 2 | Topic labels too broad | Reuse existing L1/L2; add operational themes and risk independently. Review `Others`. | Label quality and overlap; no claim a rule beats existing classification without evaluation. |
| 2 | No comparable growth signal | Collect timestamped engagement snapshots of identified notes. | Refresh capability and permissions; likes/comments are not reach or unique users. |
| 2 | No systemic issue loop | Named owner, containment, hypothesis versus confirmed root cause, permanent fix, ETA, 4/8-week checks. | Comparable coverage before/after; outcome evidence and functional commitment. |
| 3 | Manual synthesis / handoffs | Generate evidence-linked digest; optional approved AI enrichment. | Approved model/endpoint, data retention/egress, and human review quality. |

## 5. What has been built

The delivered `xhs-pulse` package is dependency-free Node.js code, with a working CLI and documented integration seams.

**Working collection-to-action path:**

`Existing XHS Output sheet → authorized GWS export → baseline/live import → canonical note ID → evidence-based risk/topic suggestions → draft alert queue + offline dashboard + CSV/digest → owned case actions / issue register → verification evidence`

| Component | Implementation and verification |
|---|---|
| Existing scraper integration | `scripts/pull-sheet.mjs` and `scripts/cycle.mjs`; real wrapper successfully read 705 rows; two full cycles executed against the live sheet. |
| Batch/file ingestion | Existing Sheets JSON, current-header CSV, JSON and JSONL; limits and atomic state validation tested. |
| Dedup and updates | XHS/RedNote aliases and signed-link query stripping; older observation protection; bounded engagement snapshots; unchanged repeats idempotent. |
| Multilingual risk | Chinese/English/Malay rules; low-engagement legal/safety signals; promotional complaints retained; unknown market retained. **Unvalidated suggestions, not trained AI accuracy.** |
| Review outputs | Offline filterable dashboard, escaped HTML, formula-safe CSV, corpus summary, observed weekly digest, source-health warning. |
| Alert queue | Reviewable, deduplicated drafts; no external delivery worker and no SeaTalk messages sent. |
| Workflow / root-cause tracking | Owner/acknowledgment/closure evidence, functional issue register, separate containment/fix, 4/8-week outcome dates. No automatic IHS match or closure. |
| Search governance | 716 candidate multilingual searches/checks across 22 issue categories (expanded after initial handover); actual partial/blocked/completed sweep logging. No query execution scheduler or planned-slot denominator. |
| Optional browser capture | Permission-gated extension; visible cards or selected text, no bypass; selected-text and fail-closed logic tested on fixtures. **Not live XHS/Chrome validated.** |
| Approved-feed interface | Bounded paginated JSON contract and errors tested with mocks. No provider was selected. |
| Optional AI | Explicit egress gate, shortlist limit, exact evidence quotes and schema validation, no rule downgrade or autonomous action. Tested with mocks, no live model call. |
| Recurrence | Complete repeatable sheet cycle and local inbox watcher are implemented. **No production scheduler or always-running service has been installed.** |

## 6. Test results and actual replay

**64 local tests passed (56 original + 8 expansion/RedNote tests).** Coverage includes multilingual triage, legal risk without virality, mixed promo+complaint, safety idioms, missing timestamps, URL identity, injection-safe reporting, atomic batch rejection, locking, paginated-feed failures, AI evidence validation, workflow/closure, known/emerging topic flags, and CLI end-to-end persistence. External feed/AI and browser fixtures are mocked, not live-service validation.

The real sheet-to-triage cycle ran twice:

| Run | Input | Newly created | Duplicates | Alert drafts |
|---|---:|---:|---:|---:|
| Initial baseline | 705 | 705 | 0 | 0 |
| Repeat live poll | 705 | 0 | 705 | 0 |

An additional sanitized-corpus replay with the final rules suggested **0 P0, 57 P1, 326 P2 and 322 P3**. These are **rule suggestions over a mixed historical corpus**, not 57 confirmed urgent live incidents. The report deliberately creates no historical alert flood or fresh SLAs, and makes no claim about missed posts or actual classification precision.

Manual inspection of an early replay caught five false P0 triggers from translated idioms/exaggeration (e.g., “scared to death” and “adding insult to injury”). The physical-harm rules were tightened and regression-tested before the final replay. This demonstrates why human calibration is needed; it does not prove remaining false positives/negatives have been eliminated.

The replay's operational keyword groups were return/refund 236; logistics 153; other 132; seller 103; service 41; fraud 40. These are newly generated coarse, overlapping-language routing choices collapsed to one operational label—not a replacement for the sheet's existing L1/L2 or a validated volume trend.

## 7. Boundaries that code does not remove

- Public official developer documentation reviewed lists authentication/token/basic-user-information functions, **not a public note-search/all-post feed**. This supports the current architecture, not the absolute claim that XHS has no APIs or could never authorize a commercial arrangement. [6](https://openaccount.xiaohongshu.com/docs/api-reference)
- Official platform terms are product/context-specific. Search found restrictions on unauthorized collection in relevant official terms; the applicable scope must be reviewed for the proposed activity. No legal approval is inferred from a publicly visible post or a third-party scraper listing. The fetched agreement URL served a dynamic page, not independently extracted full terms. [7](https://agree.xiaohongshu.com/h5/terms/ZXXY20260630004/-1)
- No CAPTCHA bypass, stealth, cookie extraction, account/proxy rotation, private API replay, request signing, or private-area scraping was implemented.
- More searches improve opportunities to discover content; they cannot guarantee 100% capture against ranked/personalized surfaces.
- OCR, video transcription, comments enumeration, a validated supplier, external notifier, IHS integration, durable enterprise evidence storage, multi-user access control and production deployment are outside the verified implementation.
- Draft memo goals such as zero Management-first discoveries are aspiration, not a defensible capture guarantee. Use sentinel hit rate, planned-search completion, sampled triage precision/misses, timeliness and verified recurrence reduction. [4](#s4-pulse-memo)

## 8. Minimal handover inputs to go further

The bulk of development and initial data review is complete. These inputs are needed for genuine live activation/improved discovery, not to finish a basic script:

1. **Existing collector access/contract:** named technical owner, source job/code or a short walkthrough, schedule, queries, lookback/pagination, OCR/comment capability and recent run logs. If expanding direct XHS capture, an authorized session and confirmation of the permitted method; use managed authentication, never paste cookies.
2. **Deployment and ownership:** approved runner with persistent state, polling cadence, actual CS/SM/PR PICs, agreed severity/SLA mapping and the reviewed alert destination/notifier contract. The package itself sends nothing externally.
3. **Optional AI approval:** approved model/endpoint and data-egress/retention rules. Rules-only operation already works; semantic AI remains off without this decision.

Start by deploying the tested sheet cycle with baseline protection, while separately validating the existing discovery job. Do not spend the first iteration rebuilding IHS integration or multiplying search queries without measuring marginal detection and agent effort.

## References and source scope

**[1] Live incident/process document** — [Google Doc](https://docs.google.com/document/d/1IcJi-YW4OZPiAdgFmTrovaZaTdNBe_x-rcIzr1knF3M/edit?tab=t.tp66hz5qc0ee). Retrieved via Google Docs API with tab content; the requested `Ian's Questions` tab and relevant incident/monitoring tabs were read. Drafts contain conflicting case dates and statuses; not all are authoritative.

**[2] Live scraper workbook** — [Google Sheet](https://docs.google.com/spreadsheets/d/1WV_YMn9vCTD8OQiUJxZ4W-Knh_52hmQc5qg6FCm8puM/edit). Metadata plus all 705 populated XHS rows were read, with bounded FB/Play Store/TikTok header/sample and design ranges. Other platforms were not exhaustively audited. No edits made.

### S3: Incident report

**[3] Uploaded `Forrest SME_XHS_TTPM Dyson Case.pdf`**, 38 pages. Text from all 38 pages reviewed; monitoring-related page 10 also inspected with model-assisted OCR. Visual logistics evidence on other image pages was not independently inspected; no visual conclusions about those images are asserted here. Pages 3, 5–13, 22–25 and 30–32 are particularly relevant. Earlier chronology drafts and hypotheses must not be merged into verified case truth.

### S4: PULSE memo

**[4] Uploaded `[Draft] Proactive Social Media Monitoring Memo.pdf`**, 4 pages. Full extracted text reviewed. Source for the proposed five-step PULSE loop, two speeds, ownership, four/eight-week checks and proposed rollout/outcome goals. Its broad cross-platform/API claims were not independently verified in this task and are not adopted as technical guarantees.

### S5: Workbook

**[5] Uploaded `Social Media AI sentiment Analysis.xlsx`**. Parsed locally from OOXML after the generic converter timed out. Relevant design notes, source priorities, envisioned flows, actual XHS schema and complete bounded XHS data were inspected. Live Google Sheet is the fresher operational reference. The source budget figures are planning notes, not a verified current XHS cost.

**[6] Official XHS developer API reference** — [API reference](https://openaccount.xiaohongshu.com/docs/api-reference), opened successfully; the reviewed directory lists authorization/token/basic-user-info endpoints. No public note-search endpoint was listed in that reference.

**[7] Official XHS agreement link** — [Agreement](https://agree.xiaohongshu.com/h5/terms/ZXXY20260630004/-1). Found through web research; direct fetch returned a dynamic HTML page. Product applicability and full operative wording require a proper current terms review; no blanket legal conclusion is made.

**[8] Supplied group-chat excerpt**, pasted by the user. Evidence for participant statements, hourly manual searches, native XHS tag notifications, local intent and open questions; no independent verification of every participant assertion.


**Latest update:** See `docs/REDNOTE_MULTILINGUAL_UPDATE.md` in the package for all 15 exact requested seeds, 22-category Malay support, English-first ordering, and RedNote domain/content caveats. The search bank is not evidence of completed native searches.
