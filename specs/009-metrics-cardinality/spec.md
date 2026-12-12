# Metrics Cardinality Bound Slice

## Status
Implemented 2026-12-11 as a bounded slice of baseline task T009,
continuing specs/001-security-hardening. Based on `main`; independent
of PRs #38-#44.

## Finding addressed
Per-route metrics were keyed by the raw request path in an unbounded
map. Any unauthenticated caller could grow it indefinitely with
invented paths (each entry also holding up to 200 latency samples) —
memory exhaustion through the observability path itself, plus
useless cardinality from UUIDs in real routes.

Route keys now collapse UUID/numeric segments to `:id`, are truncated
to 200 characters, and distinct keys are hard-capped at 200 with
overflow aggregated under `__other__`. Global metrics are unchanged.

## Out of scope
- Metrics persistence/export format changes.
- Any tax rule, calculation, migration, workflow, or Render change.

## Verification
`npm run check` and `npm test`, including
`tests/metricsCardinality.test.ts` (segment collapsing, length bound,
hard cap with overflow bucket).
