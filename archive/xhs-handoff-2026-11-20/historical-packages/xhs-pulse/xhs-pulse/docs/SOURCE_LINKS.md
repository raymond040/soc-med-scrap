# Source navigation repair

The collector normalized note IDs to clean Xiaohongshu URLs for deduplication. These are identity references, not verified working permalinks. The selected live note returned RedNote page-unavailable error 300031 when opened using a clean direct URL.

The dashboard now uses **Find on RedNote/XHS** search links. For title-only captures it searches the captured title; other imports prefer the recorded query. Clean direct links remain explicitly **unverified**. A selectable search URL is shown on each card. Search ranking and post availability can change; matching results must be checked by a reviewer.

CSV compatibility: column B retains the canonical reference URL, with its header renamed to `Canonical reference URL (not verified)`. Two columns are appended: `Find on platform (search fallback)` and `Direct note URL (unverified)`. No signed navigation parameters, session cookies or account credentials are embedded.

Live verification: searching RedNote for `投诉KPDN ezadu` returned the exact note ID `69acca0c000000002603feaf` as the first result without a login or CAPTCHA challenge. A subsequent native title-click was intercepted and did not verify full-post opening. This is a verified search fallback, not verified full-post navigation, and does not establish why the clean direct URL failed.

Local regression suite: 70/70 passed, including URL encoding, domain selection, HTML escaping and CSV fields. Local tests do not validate navigation from the file-preview UI.
