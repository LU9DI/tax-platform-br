# Account Input Hardening Slice

## Status
Implemented 2026-12-11 as a bounded slice of baseline task T009,
continuing specs/001-security-hardening. Based on `main`; independent
of PRs #38/#39/#40.

## Findings addressed
Spec 001 bounded credential inputs on register/login, but the account
routes bypassed those helpers:

1. `POST /api/platform/password` accepted a new password of any length
   past bcrypt's 72-byte truncation point (distinct passwords becoming
   equivalent), stringified non-string inputs, and compared the current
   password with an unbounded `bcrypt.compare`. It now uses
   `parseNewPassword` (10+ characters, 72-byte cap),
   `parseLoginPassword` for the current password, and `verifyPassword`
   (dummy-hash comparison when the row is missing).
2. `PATCH /api/platform/me` stringified arbitrary JSON values into
   stored profile fields (`String({})` → `"[object Object]"`), accepted
   any timezone/locale string, and validated email with a weaker,
   unbounded pattern than registration. Validation now lives in
   `src/core/profile.ts`: strict types, real IANA timezone check,
   BCP-47-shaped locale, and the shared `parseEmail` (254-char cap).
   Omitted-field defaults are unchanged.

## Out of scope
- Email change confirmation flow (product decision; current behaviour
  changes the address immediately for the authenticated user).
- Session revocation after password change (needs token versioning).
- Any tax rule, calculation, migration, workflow, or Render change.

## Verification
`npm run check` and `npm test`, including
`tests/accountInputHardening.test.ts` (password bounds incl. multibyte,
profile defaults, normalization, mistyped/invalid field rejection).
