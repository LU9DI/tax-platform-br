# Security Hardening Slice — Auth, JWT, Metrics, Request IDs

## Status
Implemented 2026-12-11 as a bounded slice of baseline task T009
(focused security review). T009 remains open for outbound integrations
and webhook/scheduler boundaries.

## Findings addressed
1. `GET /api/metrics` failed open in production when `METRICS_TOKEN` was
   unset: an absent `x-metrics-token` header compared equal to the unset
   env var. Now fails closed and compares in constant time.
2. JWT verification did not pin the algorithm and accepted tokens without
   `exp` (which never expire). HS256 is now pinned on sign and verify,
   and `exp` is required. Tokens already issued (HS256 with `exp`) remain
   valid, including during secret rotation.
3. Login skipped the bcrypt comparison when the email was not registered,
   leaking account existence through response timing. The comparison now
   always runs (against a dummy hash when the account is missing).
4. Registration accepted passwords past bcrypt's 72-byte truncation limit
   (distinct passwords could become equivalent) and unbounded email /
   password inputs. Inputs are now type-checked and bounded; login keeps
   a wider bound so pre-existing accounts still authenticate.
5. Client-supplied `x-request-id` was reflected into response headers and
   logs after only length truncation. Only `[A-Za-z0-9._-]{1,128}` is
   accepted now; anything else is replaced with a generated UUID.

## Out of scope
- Issuer/audience claims (would invalidate live sessions; decide separately).
- Rate-limit keying behind proxies (`trust proxy`) — needs deployment facts.
- Any tax rule, calculation, migration, or workflow change.

## Verification
`npm run check` and `npm test`, including `tests/securityHardening.test.ts`
(algorithm confusion, `alg=none`, missing/expired `exp`, credential bounds,
dummy-hash verification, metrics fail-closed, request-ID sanitization).
