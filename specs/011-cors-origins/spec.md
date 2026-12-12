# CORS Origin Validation Slice

## Status
Implemented 2026-12-11 as a bounded slice of baseline task T009,
continuing specs/001-security-hardening. Based on `main`; independent
of PRs #38-#46.

## Finding addressed
`CORS_ORIGIN` was split on commas and passed verbatim to the CORS
middleware with `credentials: true`. A `*` entry, a malformed value,
or an origin with a path/credentials would be handed to the browser
as-is. Entries are now parsed as exact http(s) origins
(`src/core/corsOrigins.ts`): wildcard, credentialed, pathed, and
unparseable entries are dropped, duplicates removed, and an empty
result keeps CORS disabled (`origin: false`) as before.

## Out of scope
- Which origins production should allow (deployment configuration).
- Any tax rule, calculation, migration, workflow, or Render change.

## Verification
`npm run check` and `npm test`, including `tests/corsOrigins.test.ts`
(valid/deduped origins, wildcard and malformed rejection).
