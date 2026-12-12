# Canonical Base Validation Slice

## Status
Implemented 2026-12-11 as a bounded slice of baseline tasks T008
(public SEO surfaces) and T009, continuing specs/001-security-hardening.
Based on `main`; independent of PRs #38-#47.

## Findings addressed
Canonical URLs, robots.txt, and sitemaps were built from
`PUBLIC_SITE_URL` verbatim or from the raw `Host` header. A crafted
Host (or a malformed env value) could inject markup/schemes into
canonical links and sitemap entries — the acquisition sitemap did not
even escape the base. `src/core/publicSite.ts` now validates both:
configured values must be clean http(s) URLs without
credentials/query/fragment, and the Host fallback only accepts a
syntactically valid `hostname[:port]`. Behaviour with a correct
configuration or a normal Host is unchanged.

## Out of scope
- Setting `PUBLIC_SITE_URL` in production (deployment configuration;
  recommended so canonicals stop depending on the Host header).
- Any tax rule, calculation, migration, workflow, or Render change.

## Verification
`npm run check` and `npm test`, including `tests/publicSite.test.ts`
(configured validation, host fallback, precedence).
