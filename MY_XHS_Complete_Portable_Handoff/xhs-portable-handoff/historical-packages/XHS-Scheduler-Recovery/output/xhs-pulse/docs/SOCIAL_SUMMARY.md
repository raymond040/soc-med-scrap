# Dashboard social listening summary

Based on the structure in the two user-provided screenshots, the dashboard now places these sections before the topic clusters and detailed human review queue:

1. **Top Viral Posts (≥20 likes):** L1 / L2 topic breakdown, total posts, explicitly recorded no-action decisions, CCS comments, SME escalations and unknown action records. Only records with captured numeric likes ≥20 qualify. This is the requested reporting threshold, not a validated virality/risk definition.
2. **New Posts (yesterday and today):** publication date, English text, original text, likes, source-search fallback, L1/L2 and recorded actions. Calendar dates use UTC+08:00 (MYT/SGT). Day-only publication dates are accepted without inventing a time. Missing dates and relative dates are unknown; collection time is not substituted.

The screenshots report historical totals of 230 viral posts and 8 new posts for 16–17 November 2026. These are format references, not current scan counts. The screenshots are cropped, so they are not a complete underlying dataset; their rows/totals were not injected into live results.

The current 138-note title-only live sample has no captured like counts or publication dates. Both sections therefore display **Not assessable**, disclose 138 unknowns, and do not imply there are no viral or recent posts. Future reports populate the sections automatically when those fields are available.

Source L1/L2 labels are used when supplied. Otherwise L1 uses the existing suggested operational-topic classifier and L2 is unclassified. Actions count only explicit text labels (`No action needed/required`, `Commented by CCS`, `Escalated to SME`) from the retained source action field. Blank/unrecognised records remain unknown; suggested owners or routes are never treated as completed actions. Counts can overlap when multiple actions are recorded.

The summaries cover the whole captured corpus; detailed-queue filters do not change them. The existing source-link caveat is unchanged: links are search fallbacks and clean direct links remain unverified.

Verification: 74/74 local tests passed. Tests cover inclusive like threshold, timezone boundary, invalid dates, missing fields, action evidence, escaping and placement before the detailed list. No new browser scan or hourly schedule was performed for this dashboard change.
