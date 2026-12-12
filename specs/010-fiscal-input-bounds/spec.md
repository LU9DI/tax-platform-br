# Fiscal Document Input Bounds Slice

## Status
Implemented 2026-12-11 as a bounded slice of baseline task T009,
continuing specs/001-security-hardening. Based on `main`; independent
of PRs #38-#45.

## Findings addressed
Fiscal document create/rectify/classify persisted free-text fields
(document type, access key, number, series, classification code/basis,
source, external id) with no type or length validation, and `raw_data`
with no shape or size cap beyond the global 1mb JSON body limit.
Non-string values reached the database driver and oversized strings
were stored verbatim for later export/rendering.

`src/core/fiscalDocumentInput.ts` now bounds each field (60-500 chars
depending on field), rejects non-strings, and requires `raw_data` to
be a JSON object of at most 64 KiB. Rectify keeps falling back to the
source document's values when a field is omitted.

## Out of scope
- Fiscal document semantics, amounts, or classification rules.
- Any tax rule, calculation, migration, workflow, or Render change.

## Verification
`npm run check` and `npm test`, including
`tests/fiscalInputBounds.test.ts` (trim/bounds, non-string rejection,
raw-data shape and size cap).
