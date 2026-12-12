# User JWT Bounds Slice

## Status
Implemented 2026-12-11 as a bounded slice of baseline task T009,
continuing specs/001-security-hardening. Based on `main`; independent
of PR #38 (cron boundary) and PR #39 (outbound integrations).

## Findings addressed
`verifyAccessToken` pinned HS256 and required `exp` (spec 001), but
accepted tokens of any size, without `iat`, with arbitrarily long
lifetimes, issued in the future, or with unbounded subjects. Tokens
this service issues always carry `iat`, live exactly 7 days, and have
a UUID subject, so verification now fails closed on anything else:

1. Token length capped at 8 KiB before parsing/verification.
2. `iat` required, not more than 60s in the future (clock skew).
3. `exp - iat` capped at the issued TTL (7 days) plus skew.
4. `sub` must be a non-empty string of at most 128 characters.

Existing sessions are unaffected: every token minted by
`signAccessToken` already satisfies these bounds, including under
secret rotation (`JWT_SECRET_PREVIOUS`).

## Out of scope
- Issuer/audience claims (decide separately; would invalidate sessions).
- Session revocation / token versioning (needs a product decision).
- Any tax rule, calculation, migration, workflow, or Render change.

## Verification
`npm run check` and `npm test`, including `tests/jwtBounds.test.ts`
(issued token still verifies, oversized token, missing iat, over-long
lifetime, future iat, oversized/empty subject).
