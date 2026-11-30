# ID social monitoring vs MY XHS: methodology and reusable framework

## Executive recommendation

**Yes: reuse a common analysis and case-management framework, but do not clone the XHS collector or copy the ID workbook unchanged.** ID already has a substantially broader documented operating model: multi-channel discovery, keyword and account/page monitoring, repeated engagement checks, differentiated follow-up/escalation, and business-level issue reporting. The best design combines ID’s operational structure with the MY pilot’s evidence preservation, translation display, deduplication, missing-data controls and auditable issue tracking. [1](#ref1) [2](#ref2)

Two different deliverables should remain distinct:
- **Analysis on existing ID data:** achievable from workbook/approved tracker exports without new social-platform access. An ID-specific importer and taxonomy/policy mapping must be implemented first.
- **New automated ID discovery and engagement refresh:** a separate connector workstream per platform. No ID collector, API entitlement, persistent access or unattended execution has been tested in this review.

This review does not establish whether XHS is or is not used in Indonesia. XHS is excluded from the proposed ID rollout because it is outside the requested ID scope and the tracker’s evidenced platform mix.

## 1. Review method and boundaries

The uploaded XLSX contains **52 worksheets**. I inventoried all 52, extracted cell values/formulas/validation lists directly from the OpenXML package after standard conversion timed out, profiled all main-tracker rows with a populated Post Link field, and read the relevant onboarding instructions, keywords, account lists, thresholds, escalation matrix, special-topic definitions and reporting templates. Report/pivot/helper tabs were inspected for structure and selected formulas; this is not a manual semantic validation of every post or a full audit of every formula in all 52 tabs. There are no embedded media files in the workbook package.

**Main-tracker counting rule:** rows 6 onward with nonblank column H, Post Link. This yields **8,382 records**, not 9,956 cases or unique posts. Of these, 8,381 have captured content; 8,333 link strings start with HTTP(S). There are 8,325 distinct trimmed raw reference strings, so 57 excess repeated-reference rows require deduplication review—not automatic deletion. Three additional rows have content but no Post Link and are outside this counting denominator. Platform-ID resolution has not been performed. [3](#ref3)

Most screening-date values are numeric Excel dates. Valid numeric values span **1 October–19 November 2026**; the export also has malformed or displaced date values. That is the file’s recorded date range, not proof of live collection or a claim that every row was captured on time. No external post links were opened, no accounts accessed, and no original workbook or MY code was modified.

## 2. The most important methodology differences

| Dimension | ID workbook evidence | MY baseline / current pilot | Implication |
|---|---|---|---|
| Objective | Capture discovered Shopee-related posts regardless of topic or sentiment; also commercial/competitive special topics | MY local intent prioritizes viral/high-risk detection; pilot retains a mixed observed corpus | Keep a broad intelligence layer plus a narrower action queue. Do not treat every post as a complaint. |
| Platforms | Broad social, community and news scope; actual rows across Threads, Facebook, Instagram/Stories, X, TikTok, news and others | Latest pilot scan is RedNote/XHS only; existing MY source workbook has other platform outputs but they are not part of this scan | Same report structure, different collectors and coverage boundaries. |
| Discovery | Manual scrolling and CX-specified keyword searches by Dedicated Screeners; separate monitored accounts/pages | Latest scan: 15 English queries, default ranking, first visible batch; not exhaustive | Add account/page and owned-mention lanes rather than merely expanding query text. |
| Keyword governance | Brand misspellings/slang, issue terms, sub-issues, program names, department ownership and change notes | 716-query multilingual plan; only 15 exact English queries executed in the latest scan | Track planned vs executed scope; do not confuse a keyword bank with completed coverage. |
| Cadence | Screening slots shown; traction columns at 0, 3, 6, 24 hours | One completed current scan; no hourly schedule running | Discovery cadence and post-refresh cadence are separate jobs. |
| Evidence depth | Post title/content, post date/time, source link, account/page and manual method fields | Current scan captured titles, likes and visible publication labels; not bodies/comments | ID classification has potentially richer input; MY title-only suggestions cannot be treated as equivalent. |
| Engagement | Views, likes, replies/comments, shares at four checkpoints; maximum metrics summarized | Latest scan: numeric likes for 141/143; comments not captured; no comparable multi-checkpoint series | Reuse checkpoint design, but store actual capture times and explicit missingness. |
| Virality | Different thresholds by platform; unsupported-platform state | MY dashboard’s ≥20 likes is a pilot summary cutoff | Never reuse 20 likes as an ID-wide virality rule or compare viral counts directly across markets. |
| Classification | Agent L1–L3, special topic; separate CX business scope, Issue/Sentiment, polarity, L4 and affected stakeholder | Coarse operational/risk rules plus title-only handling suggestions; translated titles | Adopt separate topic, sentiment, severity, handling and business-interest dimensions. |
| Action logic | Follow-up and escalation are explicitly separate; sensitive/special/high-profile cases route differently | Needs handling / No CS handling suggested / Review needed are preliminary suggestions | Replace one binary decision with separate response, escalation and intelligence decisions. |
| Follow-through | Action → response → result; case IDs and escalation destinations | Pilot has audit/ownership/closure mechanisms but no automatic case-system linkage | Preserve recorded actions; do not overwrite them with generated recommendations. |
| Reporting | Weekly/monthly themes, buyer/seller views, known/emerging/spiking labels and CS-ticket comparison templates | Dashboard, viral/new-post summary, digest and functional issue register | Build operational and management views from one normalized evidence layer. |
| Coverage limits | README explicitly acknowledges misses due to manual work/algorithmic feeds | MY searches are partial and recall is unmeasured | Neither system demonstrates full-platform coverage or a market sentiment census. |

Sources: [1](#ref1), [2](#ref2), [4](#ref4), [5](#ref5), [6](#ref6), [7](#ref7).

## 3. Actual ID scope in the supplied main tracker

These are **record counts before post-ID deduplication**, not complaint volumes or channel reach. Case-normalized Facebook combines the two spelling variants. [3](#ref3)

| Channel label | Records |
|---|---:|
| Threads | 5,205 |
| Facebook / facebook | 1,147 |
| Instagram Stories | 668 |
| Twitter/X | 477 |
| News Media | 336 |
| Instagram | 285 |
| TikTok | 137 |
| Others | 50 |
| Media Konsumen | 41 |
| YouTube | 19 |
| LinkedIn | 14 |
| Google My Business | 3 |
| **Total** | **8,382** |

Threads accounts for approximately **62.1% of recorded rows**. This makes it a sensible first ID pilot source for importer/report validation; it does **not** establish that Threads contains 62.1% of all ID social discussion. Instagram Stories are not interchangeable with persistent Instagram posts. News and consumer-media articles need article-level evidence and source handling, not a mandatory likes-based score.

### Broader than return/refund and logistics

ID’s taxonomy includes Account & Fraud, Digital Product, BD/seller programs, Logistics, Content & Legal, Food Delivery, General/technical issues, Return/refund, Seller Operations, Marketing, Shopee Payment, ShopeePay, credit and SPX Instant. The special-topic sheets go further: seller fees, ads/GMV Max, affiliate commission, onboarding, RM/KAM support, driver welfare, policy/regulatory topics and competitor commercial programs. Some topics have remove/review notes; their presence is not proof that every row is an approved active scope. [4](#ref4) [7](#ref7)

**A critical adaptation:** the MY pilot currently often labels promotional/seller-education material “No CS handling suggested.” That must not become “exclude from ID analysis.” A fee announcement, competitor incentive, seller-policy discussion or neutral program question can be valuable business intelligence without needing a CS reply.

## 4. ID’s virality and escalation logic

### 4.1 Documented high-traction thresholds

The threshold tab is marked **Proposed**, last updated July 2026, with a six-month review note. It says any threshold qualifies (OR logic), while also instructing use of second-layer metrics if first-layer metrics cannot be seen. **That precedence needs owner confirmation.** The main-tracker formulas generally OR the available metric comparisons; they do not enforce second-layer-only fallback. [5](#ref5)

| Platform | Views | Likes | Comments | Shares |
|---|---:|---:|---:|---:|
| TikTok | ≥25,000 | ≥1,000 | ≥100 | ≥250 |
| Instagram | ≥2,000 | ≥400 | ≥70 | ≥70 |
| Twitter/X | ≥500 | ≥250 | Not specified | Not specified |
| Threads | ≥30,000 | ≥75 | ≥55 | ≥8 |
| Facebook / Telegram groups | No numeric threshold defined in this table | — | — | — |

**Do not copy the formulas uncritically:** the written table uses ≥, while inspected formulas use strict >. A post exactly on the boundary can be classified differently. An older tab also contains formulas treating Threads like X (>500 views or >250 likes), unlike the current reference table. Main-tracker sampled formulas point to the dedicated Threads thresholds. This is evidence of version inconsistency in the export, not proof that every current live calculation is wrong.

### 4.2 Replying and escalating are different decisions

The escalation matrix differentiates: [6](#ref6)
- Special topic: follow-up on the issue plus business/CA/CX escalation, with SWAT added for the indicated high-complaint levels.
- Non-special operational issue: follow-up even when traction is low; escalation depends on complaint severity/traction.
- Non-special sentiment: may need no direct follow-up, while still requiring escalation if high-risk or high-traction.
- Sensitive political/government/cross-border issues: no direct follow-up in the summarized matrix, but escalation to CA/business/CX.
- SWAT special-user cases: a separate routing exception.

**HCP0/1/2, Hard Complaint and our pilot P0/P1 labels are not proven equivalents.** Retain source values and agree the mapping with ID. Do not infer high-profile status or sensitive user attributes from public content; use approved internal flags only.

## 5. Gaps to fix rather than reproduce

### 5.1 Workflow is much better documented, but “solved” is not one outcome

Among the 8,382 linked/reference-filled rows: [3](#ref3)
- Action populated: **8,308**; **5,170** are explicitly “No FU.” These are recorded decisions, unlike MY’s unreviewed suggestions.
- Created-by-screener Case ID populated: **8,294**. Presence is not validation that the case exists or belongs to the right post.
- Result “Issue Solved”: **791**.
- Result “Solved due to No Response (1x24hrs)”: **1,752**.

Never merge the last two into a verified resolution rate. Recommended outcomes: confirmed resolved; administratively closed/no response; unresolved; in progress; no action required. A deleted/private post is another separate source-access state—not proof of resolution.

### 5.2 Business labels are incomplete across this export

CX Business Scope, Issue/Sentiment and sentiment polarity are each populated in **1,437/8,382 rows (17.1%)**; Case Severity is populated in **1,356/8,382**. This may reflect a selected reporting cohort, backlog or a separate tab/process—not necessarily noncompliance. Until that selection rule is known, a sentiment percentage over those labels describes the labeled subset only. Agent L1–L3 is substantially more complete, but the labels contain English/Indonesian synonyms and taxonomy drift. [3](#ref3)

### 5.3 Metrics need null reasons, timestamps and threshold versions

The workbook mixes numbers with dashes, deleted/private markers and other text in engagement fields. Initial numeric likes exist in **6,783/8,382** records; initial numeric comments in **6,883/8,382**. A missing or inaccessible count is not zero. Four checkpoint columns do not prove checks occurred exactly on schedule; actual refresh timestamps are not present in those repeated metric columns. Maximum views/likes/comments/shares may come from different checkpoints, so their combination is not a single observed moment. Keep the maximum as a derived summary, not as a substitute for the time series. [3](#ref3)

### 5.4 Export formulas and dates need validation

The main export includes cached #REF!/#VALUE! errors; examples include AW6/AX6, U2633, AE4849/AJ4849 and BG5086. Some summary functions are represented by exported Google-specific wrappers. These may be export/compatibility issues as well as genuine source problems; the live source was not checked. The baseline label “Avg L4W” is also inconsistent in inspected template formulas: some average three prior weeks, others include four weeks/current week. Set one metric definition before copying trend calculations. [3](#ref3) [8](#ref8)

### 5.5 An AI worksheet is not evidence of end-to-end automation

“WF Claude Automation” contains classification work, rules/explanations and a small number of confidence entries. It also has numbered placeholder rows, so its 825 nonempty rows are not 825 completed analyses. This does not establish automated discovery, unattended refresh, reliable row alignment or classifier accuracy. Confidence values are not evaluation results. A small spot-check found explanations that appear inconsistent with adjacent text; review row alignment before treating these as training labels. [9](#ref9)

### 5.6 Preserve the discovery limitation honestly

The README says manual discovery can miss posts. Neither the workbook nor our current MY pilot provides a planned-query/account denominator, full-platform ground truth or proven recall. Add run logs and a known-post test set, but label any resulting recall as **recall on that test set**, not all posts in the market.

## 6. Proposed shared framework: one core, separate market configurations

**Flow:** approved source/export → source normalization and deduplication → original text/evidence → topic and sentiment → risk/traction/handling recommendations → reviewed action and case linkage → recurring-issue analysis → functional fix and verification.

| Layer | Common design | MY configuration | ID configuration |
|---|---|---|---|
| Source collection | Per-platform connector and explicit coverage log | XHS/RedNote plus separately authorized MY sources | Tracker export initially; later ID-priority social, account/page and news sources |
| Discovery lanes | Keywords; monitored accounts/pages; owned tags/inbox; news; explicit internal referrals | English/Malay/Chinese, MY entities and MY special topics | Bahasa Indonesia/English, local slang, ID business programs and approved competitor lane |
| Evidence | Platform-native identity, original navigation link, publication time, first/last observation, evidence scope, provenance | Keep original Chinese/Malay/English + smaller English translation | Keep original Bahasa/other language + English for regional reporting where required |
| Classification | L1–L4, stakeholder, Issue/Sentiment, polarity, special-topic tag, confidence/evidence | Map MY labels; do not force ID-only products into MY | Preserve ID labels and map synonyms into stable IDs |
| Risk/traction | Severity independent of engagement; platform threshold version; growth based on actual snapshots | Calibrated XHS threshold; current ≥20 cutoff remains pilot-only | Owner-confirmed ID platform rules; not-defined state for uncalibrated surfaces |
| Decisions | Direct response? Escalation? Business-intelligence retention? Review required? | MY duty/SME routing | ID CCS/CA/SWAT/business/CX matrix and exceptions |
| Case operations | Actual owner, case reference, acknowledgment, response, containment and outcome evidence | Local MY systems/permissions | Preserve existing ID case links and recorded actions; avoid duplicate tickets |
| Management view | Known/new/emerging/spiking themes; comparable windows; business owner; evidence and corrective action | MY weekly PULSE | ID buyer/seller/driver/merchant/affiliate and business-scope views |

### Minimum normalized data model

Use separate related tables rather than one increasingly wide sheet:
1. **Posts:** market, platform, native ID, original permalink, source reference, publication time/precision/timezone, first_seen, original text, English translation, captured scope and evidence reference.
2. **Discovery runs:** intended query/account/page, platform, sort/lookback, actual start/end, completed/partial/blocked, records returned, failure reason and last successful run.
3. **Engagement snapshots:** post ID, actual observed_at, scheduled checkpoint, views/likes/comments/shares and per-metric missing reason. Observation-relative 0/3/6/24-hour checkpoints are the proposed interpretation; confirm this anchor with ID.
4. **Classification:** stable taxonomy IDs, stakeholder, issue vs sentiment, polarity, special topic, severity, source label vs generated suggestion, reviewer and taxonomy/model/rule version.
5. **Case actions:** recommendation and actual decision separately; response/escalation destinations, actual owner, linked case IDs, action time, reply/outcome, closure reason and evidence.
6. **Issue register:** linked distinct posts/cases, known/emerging status, hypothesized versus confirmed root cause, containment, permanent fix, owner/ETA and outcome checks.

Keep identity separate from clickable navigation links. Never repeat our earlier XHS mistake of assuming that a stripped clean URL is a tested working permalink. Cross-platform copies should be linked to an issue/campaign cluster, not automatically collapsed into one post. One post, one CS case and one systemic issue are different units.

## 7. Reuse versus engineering work

| Component | Reuse assessment |
|---|---|
| Original-first bilingual cards, compact dates, filters, CSV/digest structure | Reuse design and helper patterns; parameterize wording, market and timezone. |
| Evidence-bound translations, audit trail, historical/live distinction, missing-not-zero approach | Reuse principles and tests. Do not claim future unattended translation is already configured. |
| Normalization and deduplication | Refactor: current canonical() accepts XHS/RedNote URLs and 24-character note IDs only. Other source identities need their own parsers and unresolved-reference handling. |
| Market handling | Refactor: current normalized hints explicitly recognize MY/SG/other, not an ID market. Do not default ID records to MY. |
| Engagement | Extend normalized schema to include views and timestamped checkpoint scheduling; preserve raw labels and missing reasons. |
| Classification and routing | Build ID-specific taxonomy and Bahasa/slang rules, special topics and escalation matrix; validate against reviewed examples. MY rules are not an ID classifier. |
| Import | Build a header-aware ID workbook/export adapter: original columns, Excel date/time conversion, case/action preservation, error quarantine, source-row traceability. |
| Source collection | New per-platform adapters/approved feeds; existing signed-in XHS access grants no ID-platform access. |
| Case-system writes and replies | Not implemented/authorized by this review; human review and supported integration required. |

**This is not a configuration-only change and not an already-built ID bot.** The shared architecture is reusable; collection and market policy must be implemented and validated separately. [2](#ref2) [10](#ref10)

## 8. Recommended rollout and acceptance checks

### Phase A — ID workbook replay, no new social access

Import a frozen copy, preserve source row references and raw actions, quarantine malformed URLs/dates, normalize channel/taxonomy labels, and create an ID dashboard with platform/business/stakeholder filters. Reconcile all source records, including the three content rows without links. Produce a separate report for labeled-subset completeness and formula disagreements. Do not create fresh alerts or imply old records are new detections.

**Acceptance:** input/output/quarantine totals reconcile; no silent losses; original text/actions/case IDs preserved; all duplicate decisions auditable; no invented counts or resolution outcomes; no automatic external actions.

### Phase B — shadow discovery on a small agreed ID scope

Start with Threads for workload relevance, plus an agreed small monitored-account/news set. That is a proposed priority, not a statement that a compliant connector is already available. Confirm collection method/access first. Run in parallel with Dedicated Screeners and compare captured post IDs for the same windows and defined source set. Add platforms only after their access and field coverage are tested. Retain manual input for unavailable/ephemeral/restricted sources.

**Acceptance:** document successful/partial/blocked runs; measure sentinel and independently reviewed-post recovery; review false positives/negatives by platform and topic; record exact engagement refresh times and unavailable fields. Use a stratified reviewed sample, not only viral posts. A proposed starting calibration sample is 100–200 posts including low-traction high-risk, sentiment-only, promo/commercial and out-of-scope examples; it is not a guarantee of statistical precision.

### Phase C — refresh, routing and management reporting

After owner confirmation, implement 0/3/6/24-hour refresh queues, retry/access-stop policy, separate response/escalation recommendations, approved handoff and weekly business reports. Capture observed delay, not merely “scheduled.” Keep high-risk review independent of the engagement-refresh cycle. No auto-response or auto-close.

**Acceptance:** ID policy-owner sign-off; explicit boundary tests for ≥ vs >; no routing equivalence assumed between HCP and P0/P1; successful refresh evidence; named operational owners; reviewed action audit; resolution and no-response closure reported separately.

### Common dashboard sections

- Coverage health first: which platforms, queries/accounts and refreshes actually ran.
- Operational queue: new/high-risk/unreviewed posts; response and escalation decisions separately; owner and due status.
- Traction: by platform, rule version and actual snapshot time, including not-assessable counts.
- Business insights: top L1/L4 themes, stakeholder split, known/emerging/spiking status and representative evidence.
- Outcomes: confirmed resolution, administrative no-response closure, unresolved, in progress and no-action decisions.
- Permanent fixes: issue owner, hypothesis/confirmed cause, containment, fix and follow-up outcome checks.

Do not sum social sweep counts, viral posts and CS tickets as three independent demand totals. The same event can appear in all three. Trend baselines should use consistent completed periods and comparable collection effort; zero baseline should display “new/not comparable,” not an invented percentage growth.

## 9. What needs ID confirmation before a live rollout

1. Authoritative live tracker/export and scope owner; whether CX annotations deliberately cover a selected subset.
2. First platforms, accounts/pages and news sources; approved access/feed/provider per surface. No credentials should be pasted into chat.
3. Current threshold version, ≥ versus >, first-/second-layer precedence, and interpretation of the four checkpoint anchors.
4. Approved HCP/HC definitions, special-topic active list, exception precedence, internal high-profile flags and routing owners.
5. Source/reporting timezone and operating hours. Do not silently reuse MY timestamps or assume one timezone for all ID content.
6. Whether historical case IDs/actions are authoritative and which case-system integration is permitted; separately define verified resolution and no-response closure.
7. Acceptance targets and an independently reviewed test set; no claim of universal recall or validated AI accuracy before evaluation.

These do not block a workbook-based analysis prototype. They do block an honest claim that a live, comprehensive, unattended ID scanning service is ready.

## Evidence references

<a id="ref1"></a>**[1] Uploaded ID workbook:** `Social Media Consolidated Tracker - 2026.xlsx`, `1st Timer READ ME!B3:D9` (objective, manual discovery, platforms, keywords/accounts, roles), `B13` (miss limitation), and archive/mirroring notes. Cell/sheet references refer to the supplied export, not a verified live source.

<a id="ref2"></a>**[2] MY baseline and current pilot:** `output/XHS_Assessment_and_Handover.md` (earlier MY source review), `output/xhs-pulse/docs/HANDLING_AND_COMPACT_CARDS.md`, and saved latest-scan state/report. The earlier assessment’s test count is historical; the current MY package has 92 passing local tests, not ID-connector or classifier-accuracy validation.

<a id="ref3"></a>**[3] ID main tracker:** `Social Media Consolidated Track!A4:BI4` headers, linked/reference-filled rows 6–8393 within allocated/formula-populated rows through 9956; full local aggregate profile of H-filled rows. `AK:AN` actions, `AO:AS` screener/case fields, `AT:AX` maxima, `AZ:BD` CX classification. Example errors: AW6/AX6, U2633, AE4849/AJ4849, BG5086. Counts are values from the export, not independently verified case outcomes.

<a id="ref4"></a>**[4] ID discovery scope:** `List Keywords!B1:H68`; `Monitoring Account & Page List` and `For AI Monitoring Account & Pag` (monthly review notes, account/page priorities); `L1-L4 Tabulation!L1:Z29`.

<a id="ref5"></a>**[5] ID traction logic:** `High Traction Threshold!B6:G15`, helper thresholds `B21:F29`, and July 2026 update note; main tracker U6/AX6 formulas; older `For CX tabulation, dont edit!W5` versus W6. The older W5 combines Threads and X; the newer formula references separate thresholds.

<a id="ref6"></a>**[6] ID escalation:** `Escalation Threshold!B4:L15`. Some criteria span visually merged cells; interpretation follows row groups, not blank-cell-as-no-rule assumptions.

<a id="ref7"></a>**[7] ID special topics:** `Special Topics!B2:K55` and `Review Special Topics` (including competitor commercial topics, department/PIC fields and remove notes). Do not interpret worksheet business claims as independently verified market facts.

<a id="ref8"></a>**[8] ID management reporting:** `New Buyer Seller Template`, `New Buyer Seller Template 2`, weekly/monthly viral tabs, `Summary Report`, `Report CCS - WIP`, `Report Biz Scope`. Baseline examples: `New Buyer Seller Template!K5`, W5 and W6 use differing windows despite L4W-style headings.

<a id="ref9"></a>**[9] ID AI work:** `WF Claude Automation`, especially rows 1–9 and numbered placeholders at the bottom. Presence of outputs/confidence is not proof of a running collector or evaluated model.

<a id="ref10"></a>**[10] Current source coupling:** `output/xhs-pulse/src/core.mjs`, canonical(), normalizeRecord() and language/market patterns; `src/report.mjs` and `src/handling.mjs`. This source inspection establishes that ID support is not currently plug-and-play.
