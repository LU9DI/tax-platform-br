# Database Connection Hardening Slice

## Status
Implemented 2026-12-11 as a bounded slice of baseline task T009,
continuing specs/001-security-hardening. Based on `main`; independent
of PRs #38-#43.

## Findings addressed
1. TLS for the Postgres pool was skipped when the connection string
   matched `/localhost|127\.0.0.1/` anywhere — a remote host like
   `localhost.evil.example`, or a password containing the word, would
   silently disable TLS. Loopback detection now parses the URL and
   matches the hostname exactly (`localhost`, `127.0.0.1`, `::1`);
   unparseable URLs fail closed (TLS required, `rejectUnauthorized`).
2. Pool sizing/timeouts from env were unbounded. `PG_POOL_MAX` is
   capped at 50 and the connect/idle/max-uses values at sane maxima.
3. No query time bound existed. `statement_timeout` (default 30s) and
   `query_timeout` (default 35s) are now set, env-overridable within
   caps, so a runaway query cannot pin a pool client indefinitely.

## Out of scope
- Connection-string secret management / rotation.
- Any tax rule, calculation, migration, workflow, or Render change.
  Note: if production queries legitimately run over 30s, raise
  `PG_STATEMENT_TIMEOUT_MS` before deploying this.

## Verification
`npm run check` and `npm test`, including
`tests/dbConnectionHardening.test.ts` (exact loopback, lookalike
remote hosts, fail-closed parsing).
