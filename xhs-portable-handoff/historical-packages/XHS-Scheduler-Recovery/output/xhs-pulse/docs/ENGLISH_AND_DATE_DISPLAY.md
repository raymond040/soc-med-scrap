# English translations and readable publication dates

## Current enrichment

143/143 titles in the current scan and 168/168 titles in the cumulative dashboard have AI English translations. Scope is captured titles only. Original titles are retained and accessible. Translations are unreviewed; ambiguity and truncation are marked inline. Allegations remain allegations.

`translation_en` is stored on the post, not mixed into the original text. It includes a hash of the original title. `englishText(post)` displays it only while the original text matches; metric-only refreshes preserve it and changed titles require new translations. This presentation enrichment does not rescore existing classifications. No external translation provider or unattended translation service was configured by this change; newly captured unseen titles still require a translation pass.

## Publication display

`publicationView(record)` normalizes the original label using that record's capture timestamp and recorded browser UTC offset. Browser offset +480 minutes was verified for this scan. Computation is stable across later report regeneration; report time is not substituted for scan time.

- Full date: `YYYY-MM-DD`; time remains unknown if absent.
- Yesterday/today with clock: `YYYY-MM-DD HH:mm MYT (UTC+08:00)`, with 24-hour time. A displayed 16:14 means 4:14 PM, not 4:14 AM.
- N minutes/hours ago: subtract elapsed time from capture timestamp, then display to minute precision with **≈** and calculated-time label. Rounded platform labels cannot establish an exact timestamp.
- N days ago: approximate calendar date, without an invented clock time.
- Month/day without year: most recent non-future matching date is used with **≈** and **year assumed**. This is not a source-confirmed year. Invalid dates/clocks are rejected; leap days are handled.

Original labels and conversion basis remain under Publication evidence. Source-confirmed dates and calendar-day resolutions stay separate from estimated/assumed dates. New Posts shows both groups and labels their counts separately; estimates are included only if their computed date falls in the report window.

CSV adds English translation, original captured text, normalized publication display and estimate flag. The public report no longer makes readers mentally convert relative labels.

Verification: 84/84 local tests passed. No new browser scan, alert delivery or hourly schedule was performed for this presentation change.
