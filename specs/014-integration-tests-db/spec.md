# Integration Tests With a Real Database — No Silent Skips

## Status
Implemented 2026-12-11 (branch/PR, no merge, no deploy, Render untouched).

## Problem (verified on main b3d77c5)
- `npm test` locally: **101 tests, 85 pass, 16 skipped, 0 fail**. The 16 are
  every database integration test: `fiscalDocumentIntegrity` (1),
  `ibsCbsOption.integration` (9), `taxAuditConcurrency` (1),
  `taxAuditImmutability` (1), `taxAuditMultiRule` (1),
  `taxAuditServiceConcurrency` (1), `taxRuleEffectivity` (1),
  `taxRulePublicationRace` (1). Each guards with
  `{ skip: !process.env.TAX_TEST_DATABASE_URL }`, so a missing/typo'd env var
  produces a green run that proved nothing about the database.
- CI (`.github/workflows/ci.yml`) already declares a `postgres:16` service
  and sets `DATABASE_URL`/`TAX_TEST_DATABASE_URL`, bootstraps
  (`scripts/ci-bootstrap.ts`) and migrates (`scripts/migrate.ts`) before
  `npm test` — but nothing asserted that zero tests skipped, and there was
  no documented one-command way to run the same thing locally.

## What this slice does
1. `npm run test:integration` (`scripts/run-integration-tests.ts`):
   - If `TAX_TEST_DATABASE_URL` (or `DATABASE_URL`) is set, uses that
     disposable database (CI service container, local Postgres).
   - Else, if Docker is available, starts an ephemeral `postgres:16`
     container on a random loopback port and removes it afterwards.
   - Else fails loudly with instructions — never silently skips.
   - Applies the baseline + all migrations from scratch
     (`ci-bootstrap` + `migrate`, both idempotent), runs the **full** suite
     and fails if any test is skipped or fails.
2. `tests/integrationGuard.test.ts`: in CI (`CI=true`) or with
   `TAX_REQUIRE_INTEGRATION=1`, a missing `TAX_TEST_DATABASE_URL` is a test
   failure, not a skip.
3. CI runs `npm run test:integration` instead of `npm test` (the only
   workflow change), so the zero-skip assertion gates every PR.
4. `tests/automatedFlow.e2e.integration.test.ts`: end-to-end over HTTP
   against the real server + real Postgres, synthetic data only:
   register → login → create MEI company (idempotency key) → ingest fiscal
   document + revenue → MEI calculation via API (audited, idempotent replay,
   `alerts` in the response) → generate DAS-MEI/DASN-SIMEI obligations
   twice (idempotent, 12 monthly + 1 annual persisted) → dashboard/calendar
   → notifications endpoint → tenant isolation (second user gets 404).
5. Acquisition automation job/cron e2e (same file): `/run` with the same
   `Idempotency-Key` twice returns `duplicate`; the cron endpoint
   (secret-authenticated) retries a seeded `outreach_failed` event, and on
   the final attempt records `retry_exhausted` (the dead-letter marker);
   a second cron tick in the same hour does not reprocess it.
   - Fix included: the secret-authenticated cron path previously ran only
     the main pass and never the recovery/retry pass, unlike the GitHub
     OIDC path. It now runs both, with the same owner limit.

## Bugs found by actually running against PostgreSQL (fixed, reproduced first)
1. `src/core/db.ts`: loopback detection was `/localhost|127\\.0.0.1/` on the
   whole URL; the double-escaped dots never match `127.0.0.1`, so pg demanded
   SSL from a loopback database ("The server does not support SSL
   connections"). CI masked it by using `localhost`. Now parses the hostname
   (`isLocalDatabaseUrl`, unit-tested incl. credentials containing
   "localhost").
2. `POST /api/revenue/:companyId` and `POST /api/payments/:companyId`
   validated `referenceMonth` as `YYYY-MM` and inserted it directly into the
   `reference_month DATE` column, which PostgreSQL rejects
   (`invalid input syntax for type date: "2026-12"`) — both endpoints always
   returned 400. Now inserts `YYYY-MM-01`, matching the existing
   fiscal-document reconcile path.

## Gaps registered with evidence (not built in this slice)
- **No IRPF/income-tax calculation exists**: no route or service matches
  IRPF/imposto de renda in `src/`; calculations today are MEI load, Simples
  Nacional annexes/Fator R/IBS-CBS options and consumption transition.
  The e2e therefore covers MEI ponta a ponta; IR e2e waits for the feature.
- **No automated tax pipeline**: ingestion, calculation and obligation
  generation are separate authenticated endpoints; nothing triggers
  calculation → obligation → alert automatically after ingestion. The e2e
  chains the endpoints with no manual step, but a server-side pipeline/job
  for tax obligations does not exist (the only cron is acquisition
  outreach, `.github/workflows/acquisition.yml`).
- **No obligation alerting**: `notifyUser` is only called for account and
  password changes (`src/routes/platformRoutes.ts`); generating DAS-MEI
  obligations creates no `user_notifications` row and no due-date alert job
  exists. The only alert surface today is the `alerts` array returned by
  the MEI load calculation.
- **Dead-letter is an event, not a queue**: exhausted acquisition retries
  end as `retry_exhausted` rows in `acquisition_events` (attempt >= 3,
  `retryable=false`); there is no dead-letter table, replay tooling or
  alerting on exhaustion.

## Out of scope
- Merge, deploy, Render changes, new tax rules or calculations.
- Testcontainers/pg-mem: real Postgres (service container in CI, Docker or
  local Postgres locally) is the faithful option; migrations use triggers,
  advisory locks and constraints that an in-memory fake would not prove.

## Verification
- Local: ephemeral PostgreSQL 16, migrations from zero,
  `npm run test:integration` — full suite, 0 skipped.
- CI: PR workflow with the `postgres:16` service; zero-skip assertion in
  the runner plus `integrationGuard` test.

## CI wiring note (2026-12-11)
The one-line workflow change (`npm test` -> `npm run test:integration` in
`.github/workflows/ci.yml`) could not be pushed through the GitHub App:
`403 Resource not accessible by integration` on tree creation when the
workflow file is included (Workflows permission). The rest of this slice is
in the PR. CI still proves the integration tests because the existing
workflow already provides the `postgres:16` service and
`TAX_TEST_DATABASE_URL`, and `tests/integrationGuard.test.ts` fails the run
if that variable disappears. Applying the one-line workflow change (by a
human or an app with Workflows permission) additionally gates on the
runner's zero-skip assertion.
