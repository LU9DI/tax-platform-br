# Rate Limiter Memory Bound Slice

## Status
Implemented 2026-12-11 as a bounded slice of baseline task T009,
continuing specs/001-security-hardening. Based on `main`; independent
of PRs #38/#39/#40/#41.

## Finding addressed
The per-IP rate limiter swept expired buckets only when the map
reached 10,000 entries, but then inserted the new bucket regardless.
Under IP churn inside a single window (all buckets still live), the
map therefore grew without bound — a memory-exhaustion vector on the
one middleware that runs before everything else.

The limiter is now a factory (`createRateLimiter`, same defaults and
env overrides as before) with a hard bucket cap: expired buckets are
swept at the cap, and if every bucket is still live, new keys get
`429` with `Retry-After` instead of an unbounded map entry.
Already-tracked IPs are unaffected.

## Out of scope
- Rate-limit keying behind proxies (`trust proxy` is set to 1 in
  server.ts; changing it needs deployment facts).
- Distributed/shared limiting across instances (single-instance today).
- Any tax rule, calculation, migration, workflow, or Render change.

## Verification
`npm run check` and `npm test`, including
`tests/rateLimitBound.test.ts` (limit enforcement, stricter auth
bucket, hard cap under IP churn).
