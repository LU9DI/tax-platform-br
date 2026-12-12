import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import { spawn, type ChildProcess } from "node:child_process";
import { randomUUID } from "node:crypto";

// End-to-end over HTTP against the real server and a real PostgreSQL.
// Synthetic data only. Covers the automated chain that exists today:
// register/login -> company -> ingestion (fiscal document + revenue) ->
// MEI calculation (audited, alerts) -> DAS-MEI/DASN obligations -> dashboard,
// plus the acquisition job/cron retry + dead-letter behaviour.
// Known gaps (no IRPF calculation, no server-side tax pipeline, no
// obligation alerting) are documented in specs/014-integration-tests-db.

const databaseUrl = process.env.TAX_TEST_DATABASE_URL;
const skip = !databaseUrl;
const port = 21000 + Math.floor(Math.random() * 8000);
const base = `http://127.0.0.1:${port}`;
const cronSecret = `e2e-cron-${randomUUID()}`;

let server: ChildProcess | undefined;
let pool: pg.Pool | undefined;

async function api(path: string, options: { method?: string; token?: string; body?: unknown; headers?: Record<string, string> } = {}) {
  const response = await fetch(`${base}${path}`, {
    method: options.method ?? "GET",
    headers: {
      "content-type": "application/json",
      ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
      ...(options.headers ?? {}),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const text = await response.text();
  let json: any = null;
  try { json = JSON.parse(text); } catch { /* non-JSON body */ }
  return { status: response.status, json, text };
}

before(async () => {
  if (skip) return;
  pool = new pg.Pool({ connectionString: databaseUrl });
  const env = { ...process.env };
  // The acquisition retry path must see "provider not configured", never a
  // real provider, whatever the host environment happens to contain.
  delete env.RESEND_API_KEY;
  delete env.RESEND_FROM_EMAIL;
  delete env.GROQ_API_KEY;
  delete env.GEMINI_API_KEY;
  server = spawn("node_modules/.bin/tsx", ["server.ts"], {
    detached: true,
    cwd: new URL("..", import.meta.url).pathname,
    env: {
      ...env,
      PORT: String(port),
      DATABASE_URL: databaseUrl,
      JWT_SECRET: env.JWT_SECRET && env.JWT_SECRET.length >= 32 ? env.JWT_SECRET : "e2e-synthetic-jwt-secret-at-least-32-chars",
      ACQUISITION_CRON_SECRET: cronSecret,
      ACQUISITION_AUTOMATION_MODE: "live",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let serverLog = "";
  server.stdout?.on("data", (chunk) => { serverLog += chunk; });
  server.stderr?.on("data", (chunk) => { serverLog += chunk; });
  const deadline = Date.now() + 60_000;
  for (;;) {
    try {
      const health = await api("/api/health");
      if (health.status === 200 && health.json?.database === "ok") break;
    } catch { /* not up yet */ }
    if (Date.now() > deadline) throw new Error(`server did not become healthy: ${serverLog}`);
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
});

after(async () => {
  // SIGKILL, not SIGTERM: the server's graceful shutdown waits on keep-alive
  // connections from fetch, which would hang the whole test file.
  if (server && server.exitCode === null) {
    const exited = new Promise((resolve) => server!.once("exit", resolve));
    try { process.kill(-server.pid!, "SIGKILL"); } catch { server.kill("SIGKILL"); }
    await exited;
  }
  await pool?.end();
});

test("automated flow: auth -> ingestion -> MEI calculation -> obligations -> dashboard", { skip }, async () => {
  const email = `e2e-${randomUUID()}@example.test`;
  const password = "synthetic-e2e-password";

  const registered = await api("/api/auth/register", { method: "POST", body: { email, password } });
  assert.equal(registered.status, 201, registered.text);
  assert.ok(registered.json.token);

  const duplicate = await api("/api/auth/register", { method: "POST", body: { email, password } });
  assert.equal(duplicate.status, 409);

  const login = await api("/api/auth/login", { method: "POST", body: { email, password } });
  assert.equal(login.status, 200, login.text);
  const token = login.json.token as string;

  const wrongPassword = await api("/api/auth/login", { method: "POST", body: { email, password: "wrong-password" } });
  assert.equal(wrongPassword.status, 401);

  // Company creation is idempotent under the same Idempotency-Key.
  const companyKey = `e2e-company-${randomUUID()}`;
  const companyBody = { legalName: "E2E Synthetic MEI", cnpj: "00000000000191", regime: "mei", activity: "servicos", openedAt: "2026-01-05" };
  const company = await api("/api/companies", { method: "POST", token, body: companyBody, headers: { "idempotency-key": companyKey } });
  assert.equal(company.status, 201, company.text);
  const companyId = company.json.id as string;
  const companyReplay = await api("/api/companies", { method: "POST", token, body: companyBody, headers: { "idempotency-key": companyKey } });
  assert.equal(companyReplay.status, 201, companyReplay.text);
  assert.equal(companyReplay.json.id, companyId);

  // Ingestion: fiscal document + monthly revenue, no manual step after this.
  const now = new Date();
  const referenceMonth = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  const document = await api(`/api/fiscal-documents/${companyId}`, {
    method: "POST",
    token,
    body: {
      documentType: "nfse",
      issuedAt: now.toISOString(),
      totalAmount: 6000,
      revenueAmount: 6000,
      externalId: `e2e-${randomUUID()}`,
      source: "e2e",
    },
  });
  assert.equal(document.status, 201, document.text);

  const revenue = await api(`/api/revenue/${companyId}`, {
    method: "POST",
    token,
    body: { referenceMonth, amount: 6000, source: "e2e" },
  });
  assert.equal(revenue.status, 201, revenue.text);

  // Calculation ponta a ponta via API: versioned MEI rule, alerts, audit row,
  // and an idempotent replay that must not duplicate the audit.
  const calcKey = `e2e-mei-${randomUUID()}`;
  const calcBody = { companyId, revenueYearToDate: 72000, month: 12, year: 2026, activity: "services" };
  const calc = await api("/api/tax/mei/load", { method: "POST", token, body: calcBody, headers: { "idempotency-key": calcKey } });
  assert.equal(calc.status, 200, calc.text);
  assert.equal(calc.json.ruleVersion.code, "MEI_2026");
  assert.ok(calc.json.estimatedDasMonthly > 0);
  assert.ok(Array.isArray(calc.json.alerts));
  assert.ok(calc.json.percentageUsed > 0);

  const calcReplay = await api("/api/tax/mei/load", { method: "POST", token, body: calcBody, headers: { "idempotency-key": calcKey } });
  assert.equal(calcReplay.status, 200, calcReplay.text);

  const audits = await pool!.query(
    "SELECT count(*)::int AS count FROM tax_calculation_audits WHERE company_id=$1 AND calculation_type='mei_load'",
    [companyId],
  );
  assert.equal(audits.rows[0].count, 1, "idempotent replay must not duplicate the calculation audit");

  const auditList = await api(`/api/tax/calculation-audits?companyId=${companyId}`, { token });
  assert.equal(auditList.status, 200, auditList.text);
  assert.equal(auditList.json.pagination.total, 1);

  // Obligation/guia generation, twice: 12 DAS-MEI + DASN-SIMEI, persisted once.
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const generated = await api(`/api/obligations/${companyId}/generate-mei`, { method: "POST", token, body: { year: 2026 } });
    assert.equal(generated.status, 201, generated.text);
    assert.equal(generated.json.monthlyDas, 12);
  }
  const obligations = await pool!.query(
    "SELECT code, status FROM tax_obligations WHERE company_id=$1 ORDER BY due_date",
    [companyId],
  );
  assert.equal(obligations.rowCount, 13);
  assert.equal(obligations.rows.filter((row: any) => row.code.startsWith("DAS-MEI-2026-")).length, 12);
  assert.ok(obligations.rows.some((row: any) => row.code === "DASN-SIMEI"));

  const calendar = await api(`/api/dashboard/${companyId}/calendar?from=2026-01-01&to=2027-12-31`, { token });
  assert.equal(calendar.status, 200, calendar.text);
  assert.equal(calendar.json.total, 13);

  const dashboard = await api(`/api/dashboard/${companyId}`, { token });
  assert.equal(dashboard.status, 200, dashboard.text);
  assert.equal(dashboard.json.revenueYearToDate, 6000);
  assert.equal(dashboard.json.revenueProvenance.sourceOfTruth, "fiscal_documents");

  // Alert surface that exists today: notifications endpoint. Obligation
  // generation creates no notification yet (documented gap in spec 014).
  const notifications = await api("/api/platform/notifications", { token });
  assert.equal(notifications.status, 200, notifications.text);
  assert.ok(Array.isArray(notifications.json.notifications));

  // Tenant isolation: another authenticated user cannot see the obligations.
  const other = await api("/api/auth/register", {
    method: "POST",
    body: { email: `e2e-other-${randomUUID()}@example.test`, password },
  });
  assert.equal(other.status, 201, other.text);
  const foreign = await api(`/api/obligations/${companyId}`, { token: other.json.token });
  assert.equal(foreign.status, 404);
});

test("acquisition job/cron: idempotent run, retry with dead-letter on exhaustion", { skip }, async () => {
  const email = `e2e-cron-${randomUUID()}@example.test`;
  const registered = await api("/api/auth/register", { method: "POST", body: { email, password: "synthetic-e2e-password" } });
  assert.equal(registered.status, 201, registered.text);
  const token = registered.json.token as string;
  const ownerId = registered.json.user.id as string;

  // Same Idempotency-Key twice: second run is a duplicate, no new side effects.
  const runKey = `e2e-run-${randomUUID()}`;
  const first = await api("/api/acquisition/automation/run", { method: "POST", token, body: { limit: 5 }, headers: { "idempotency-key": runKey } });
  assert.equal(first.status, 200, first.text);
  const second = await api("/api/acquisition/automation/run", { method: "POST", token, body: { limit: 5 }, headers: { "idempotency-key": runKey } });
  assert.equal(second.status, 200, second.text);
  assert.equal(second.json.status, "duplicate");

  // Seed a lead whose outreach already failed twice and is due for retry.
  // Mode is "live" but no email provider is configured, so the retry fails
  // again, exhausts the budget (attempt 3) and lands in the dead-letter
  // marker `retry_exhausted`.
  const leadId = randomUUID();
  await pool!.query(
    "INSERT INTO acquisition_leads (id,email,name,company,source,country,language,score,status,owner_id) VALUES ($1,$2,'E2E Lead','E2E Co','e2e','BR','pt',50,'executed',$3)",
    [leadId, `lead-${randomUUID()}@example.test`, ownerId],
  );
  await pool!.query(
    "INSERT INTO acquisition_events (id,lead_id,type,metadata,owner_id,idempotency_key) VALUES ($1,$2,'outreach_failed',$3,$4,$5)",
    [
      randomUUID(),
      leadId,
      JSON.stringify({
        product: "tax-platform-br",
        channel: "email",
        retryable: true,
        attempt: 2,
        nextRetryAt: new Date(Date.now() - 60_000).toISOString(),
        subject: "E2E",
        body: "E2E synthetic outreach",
        fingerprint: `e2e-${randomUUID()}`,
        reason: "processing_failed",
      }),
      ownerId,
      `e2e-failed-${randomUUID()}`,
    ],
  );

  const unauthorized = await api("/api/acquisition/automation/cron", { method: "POST", body: { limit: 20 } });
  assert.equal(unauthorized.status, 401);

  const cronHeaders = { "x-acquisition-cron-secret": cronSecret };
  const cron = await api("/api/acquisition/automation/cron", { method: "POST", body: { limit: 20 }, headers: cronHeaders });
  assert.equal(cron.status, 200, cron.text);

  const exhausted = await pool!.query(
    "SELECT count(*)::int AS count FROM acquisition_events WHERE owner_id=$1 AND lead_id=$2 AND type='retry_exhausted'",
    [ownerId, leadId],
  );
  assert.equal(exhausted.rows[0].count, 1, "final retry attempt must record the dead-letter marker");

  // A second cron tick in the same hour must not reprocess the dead letter.
  const cronAgain = await api("/api/acquisition/automation/cron", { method: "POST", body: { limit: 20 }, headers: cronHeaders });
  assert.equal(cronAgain.status, 200, cronAgain.text);
  const exhaustedAgain = await pool!.query(
    "SELECT count(*)::int AS count FROM acquisition_events WHERE owner_id=$1 AND lead_id=$2 AND type='retry_exhausted'",
    [ownerId, leadId],
  );
  assert.equal(exhaustedAgain.rows[0].count, 1);
});
