# Data and integration contract

## Preferred input

```json
{
  "records": [{
    "url": "https://www.xiaohongshu.com/explore/000000000000000000000001",
    "text": "Original visible text — synthetic example",
    "translation": "Optional existing translation",
    "ocr_text": "Optional already-approved OCR output",
    "published_at": "2026-11-17",
    "observed_at": "2026-11-17T08:00:00Z",
    "likes": 52,
    "comments": 38,
    "shares": null,
    "source": "approved_collector",
    "source_ref": "run-label/row-label",
    "query": "Shopee MY refund",
    "market_hint": "MY",
    "capture_scope": "visible_card_partial",
    "evidence_ref": "Approved evidence-store reference"
  }]
}
```

`observed_at` is when the collector actually observed these supplied values. Do not manufacture an earlier detection timestamp. If absent, the pipeline uses import time and explicitly labels historical detection unknown. `published_at` can preserve original relative/day-only text but only an exact ISO timestamp with explicit timezone is eligible for exact-time analysis. No timing precision is inferred from note IDs.

The actual existing sheet columns are supported directly. Text, translation and OCR remain distinct; the system does not claim to have produced translations or read images merely because an import contains `[Image text]`.

## Identity / updates

`xiaohongshu.com` and `rednote.com` explore/search_result/discovery/item permalinks normalize to `xhs:24_HEX_NOTE_ID`. Query parameters, including `xsec_token`, are stripped from normalized links. Canonical source links may need a logged-in session and may not open successfully without the platform's original share context; retain original evidence in an approved evidence store, not state logs. Short `xhslink.com` links remain unresolved and cannot deduplicate reliably against final note IDs. Resolve manually using a permitted browser if needed.

Older observations never overwrite newer ones. Same note + same text + same counts + same rule policy produces no new draft. Changes in content or risk can produce a new draft; metrics-only refresh of a closed issue does not reopen it unless severity increases. Engagement snapshots are capped at 168/note and content fingerprints at 30 revisions/note; full historical text revisions are not an evidentiary archive.

## Alert drafts

Alert key is a hash of note ID, rule priority and normalized content fingerprint. Payload has note ID, source link, evidence-based reasons, redacted excerpt and review status. Default `delivery` is `not_sent`. `review-alert` never sets sent status and there is no delivery worker in this pilot. A production notifier needs its own service contract, idempotency ledger, retry policy, uncertain-send reconciliation and permissions.

## State and reports

JSON state schema 1. Atomic rename + exclusive `.lock` protects local single-writer persistence. Failed parsing/batch validation leaves previous state intact. Report files are generated after the state commit; if report generation fails, rerun `report`, not the source mutation. Report files themselves are atomically replaced per file, not as a multi-file transaction. Audit log is local and editable by a file owner, not tamper-proof.

CSV cells are escaped against spreadsheet formula injection. HTML source text is escaped and has no remote assets. State can retain post-embedded personal data; normalized authors and signed URL query strings are omitted. Redaction is not comprehensive anonymization.

## Deliberate non-capabilities

No guarantee of full-platform coverage, comments enumeration, private posts, deleted-note recovery, video transcription, image OCR engine, original screenshot capture, XHS login, geographical filter accuracy, Boolean query semantics, browser scheduling, validated AI accuracy, IHS ticket API, Google Sheet writeback, SeaTalk delivery, or automatic root-cause confirmation.
