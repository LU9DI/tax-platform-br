# Outbound Integration Hardening Slice

## Status
Implemented 2026-12-11 as a bounded slice of baseline task T009
(focused security review of outbound integrations and webhook/scheduler
boundaries), continuing specs/001-security-hardening and
specs/002-cron-boundary-hardening (PR #38, not yet merged; this branch
is based on `main` and touches `src/integrations/sentinel.ts`, so a
small textual conflict with PR #38 is possible when both merge).

## Findings addressed
1. `SENTINEL_URL` was used as-is: a misconfigured `http://` endpoint
   would receive the HMAC-signed signal in cleartext, and URLs with
   embedded credentials, query strings, or fragments were accepted.
   The URL is now validated: `https` only (`http` solely for loopback
   development), no credentials/query/fragment; anything else fails
   closed (signal skipped), matching the existing unconfigured path.
2. The Gemini API key was sent in the request URL query string
   (`?key=...`), where URLs are routinely logged by proxies and
   observability tooling. It now goes in the `x-goog-api-key` header.
3. Provider responses (Groq/Gemini/Resend) were read fully into memory
   with `r.text()` before the 200k size check ran, so an oversized
   response could exhaust memory before being rejected. The body is
   now read with a hard streaming byte cap (plus a declared
   `content-length` pre-check), cancelling the stream past the cap.
4. The Sentinel retry loop never consumed the response body, holding
   sockets open across retries. The body is now cancelled.

## Out of scope
- Issuer/audience claims on user JWTs (decide separately; see spec 001).
- Rate-limit keying behind proxies (`trust proxy`) — needs deployment facts.
- Distribution/CRM adapters (Buffer/HubSpot are status-only today; T006
  requires verified/configured integrations before adding adapters).
- Any tax rule, calculation, migration, workflow, or Render change.

## Verification
`npm run check` and `npm test`, including
`tests/outboundHardening.test.ts` (https enforcement, loopback
exception, credential/query/fragment rejection, streaming byte cap,
declared-length pre-check).
