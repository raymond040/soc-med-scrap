# Browser-assisted collection adapter — status and limitations

This is an optional user-triggered Chrome Manifest V3 extension, **not** a live-validated unattended XHS scraper. Its selected-text export logic was tested on a synthetic DOM fixture. Current production XHS selectors and the complete Chrome extension workflow were not exercised.

## Deployment preconditions

Confirm the precise collection activity is permitted under applicable platform terms and organizational guidance. A public page or an extension checkbox is not legal authorization. No blanket permission to automate XHS is asserted.

On an approved Chrome environment, load `extension/` using the organization's approved extension distribution process (developer unpacked loading only if allowed). Manually sign in to an authorized XHS/RedNote session. Complete any verification yourself; do not share cookies. Search using the agreed matrix, apply an actually available recency filter, and note the real sort mode.

Click the extension, enter the actual query, operator/account labels and sort, and select:

- **Visible cards:** captures note links and visible card text from experimental `section.note-item`, `div.note-item`, `article`, or `[data-testid="note-card"]` containers. It does not scroll to collect hidden/off-screen results.
- **Selected text:** open one note and select the relevant visible text before opening the popup. If the site or browser clears the selection, recapture with a manual export instead.

Export saves a JSON file through the browser's ordinary download mechanism. Check completion, then put that completed file into the inbox. Nothing is sent to a backend by the extension. It records a **partial** coverage attempt only. More thorough manual sweeps must be logged separately; do not call one viewport a completed hourly sweep.

## Fail-closed behavior

Unexpected hostname, visible login/verification dialog, no usable note URL, no selected text, or zero recognized visible cards stops capture. Treat this as a collection failure/partial check, not zero complaints. Selector checks are heuristic and will not detect every login/block state; if you see any block or misleading output, stop manually. Export is capped at 100 records and marks truncation.

## What this adapter does not do

No account rotation, browser profile management, anti-detection settings, CAPTCHA solving, hidden API interception, XHS signing scripts, credential access, automatic page traversal, automatic query execution, scraping of private areas, or comments expansion. Cards may include author text; the normalizer drops an explicit author field but card text can still contain names. Review/redact before sharing.

For actual new-discovery automation, first inspect and validate the **existing** MY scraper job or select an authorized supplier with a demonstrated note-search/export contract. Run a controlled side-by-side pilot against a human-labeled sentinel set. This code provides the downstream pipeline and a collection seam; it does not make an inaccessible feed exist.
