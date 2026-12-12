# Cron / Outbound Boundary Hardening Slice

## Status
Implemented 2026-12-11 as a bounded slice of baseline task T009
(focused security review of outbound integrations and webhook/scheduler
boundaries), continuing specs/001-security-hardening. T009 remains open
for any remaining outbound surface not covered here.

## Findings addressed
1. `POST /api/acquisition-automation/cron` compared the shared
   `X-Acquisition-Cron-Secret` header with `===`, a timing oracle, after
   truncating the header to 200 characters. The comparison is now
   constant-time (SHA-256 digests + `timingSafeEqual`), fails closed when
   the secret is unset, and bounds both sides to 512 characters.
2. The GitHub OIDC check truncated the `Authorization` header to 500
   characters before parsing. Real GitHub OIDC JWTs with the standard
   claim set exceed that, so valid schedule tokens were silently cut and
   rejected. The bound is now 8 KiB.
3. OIDC validation accepted tokens at their exact `exp`, did not require
   `iat`, and placed no cap on token lifetime. `exp` must now be in the
   future, `iat` is required (60s clock skew), lifetime is capped at
   2 hours, and `nbf` is honoured with the same skew.
4. The GitHub JWKS response was parsed unbounded. It is now capped at
   64 KiB / 32 keys, RSA keys only, still cached for one hour, and any
   fetch/parse failure fails closed.
5. The Sentinel outbound integration followed redirects with a signed
   payload. It now uses `redirect: "error"`, matching the acquisition
   provider client, so a signed signal cannot be redirected to another
   host.

The OIDC claim pinning itself (issuer, audience `filtra-acquisition`,
repository `LU9DI/tax-platform-br`, owner, `refs/heads/main`,
`schedule` event, RS256) was already correct and is unchanged. Auth
logic moved to `src/core/cronAuth.ts` so it is unit-testable without a
database; the route contract is unchanged.

## Out of scope
- Issuer/audience claims on user JWTs (decide separately; see spec 001).
- Rate-limit keying behind proxies (`trust proxy`) — needs deployment facts.
- Minimum length policy for `ACQUISITION_CRON_SECRET` (would break an
  existing short secret; rotate to a long random value instead).
- Any tax rule, calculation, migration, workflow, or Render change.

## Verification
`npm run check` and `npm test`, including
`tests/cronBoundaryHardening.test.ts` (secret fail-closed/exact/oversized,
valid >500-char OIDC token, wrong repo/ref/event/audience/issuer,
expired/future/over-long-lived tokens, non-RS256, tampered signature,
unknown kid, JWKS unavailable/oversized, malformed headers).
