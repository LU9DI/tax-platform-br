# CSV Export Hardening Slice

## Status
Implemented 2026-12-11 as a bounded slice of baseline task T009,
continuing specs/001-security-hardening. Based on `main`; independent
of PRs #38-#42.

## Findings addressed
1. `GET /api/tax/calculation-audits/export?format=csv` quoted cells but
   did not neutralize spreadsheet formula injection: a stored value
   starting with `=`, `+`, `-`, `@`, tab, or CR (e.g. in rule
   references or JSON payloads) would execute as a formula when the
   export is opened in Excel/Sheets. Cells now go through
   `escapeCsvCell` (`src/core/csv.ts`), which prefixes such values
   with a single quote before RFC 4180 quoting.
2. `companyId` was interpolated into the `Content-Disposition`
   filename without validation. Both calculation-audit endpoints now
   require a UUID `companyId` (400 otherwise), matching the company
   id format used everywhere else.

## Out of scope
- Export format/content changes beyond escaping.
- Any tax rule, calculation, migration, workflow, or Render change.

## Verification
`npm run check` and `npm test`, including
`tests/csvExportHardening.test.ts` (quoting, formula neutralization,
UUID validation).
