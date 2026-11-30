# Likes and publication-label capture

Visible RedNote card fields were inspected live: `.like-wrapper .count` for the displayed like label, `.time` for the publication label, and `.title` for the post title. Extraction reads rendered DOM rather than hidden application state. Page-shell completion is insufficient: verify card counters actually loaded before capturing. The browser-assist extension now exports these fields as well; extension installation/live execution remains unverified.

`src/capture-fields.mjs` preserves raw labels. It resolves explicit full dates and today/yesterday calendar labels only when a browser UTC offset is supplied from observed evidence. It never reconstructs an exact timestamp from a note ID, missing year, approximate elapsed label or a minute-only clock. Browser offset +480 minutes was observed for the live scan.

Ingestion retains `published_label`, `publication_precision`, `publication_basis` and `likes_label`. Changes to publication metadata refresh existing records even when text and numeric engagement are unchanged. No observed value of `Like` is assumed to be numeric zero.

Reports append these metadata fields to CSV and show publication evidence separately from collection time. New-post summaries include date-confirmed posts and a separately labelled minute/hour recent-candidate list. Only date-confirmed posts contribute to the calendar-date count. Calendar windows use UTC+08:00. Relative labels remain tied to each record's observation timestamp; recent candidates appear only when captured on the report's local calendar date, so yesterday's elapsed label is not reused as a fresh signal.

Live results, evidence limits and example labels are documented in `output/xhs-live/LIKES_AND_PUBLICATION_SCAN_REPORT.md`. Local test suite: 78/78 passed. No permanent-login guarantee, detection-evasion feature or hourly schedule was added.
