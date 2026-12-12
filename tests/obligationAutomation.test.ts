import test from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import { randomUUID } from "node:crypto";
import {
  planMeiObligations,
  obligationAlertKind,
  runObligationAutomation,
} from "../src/services/obligationAutomationService.js";

// --- Planner: same codes/due dates the manual generate-mei route already used ---

test("planner emits 12 DAS-MEI (due day 20 of next month) plus DASN-SIMEI (May 31 next year)", () => {
  const plan = planMeiObligations(2026, "2026-01-01");
  assert.equal(plan.length, 13);
  assert.deepEqual(plan[0], { code: "DAS-MEI-2026-01", name: "DAS-MEI", dueDate: "2026-02-20", status: "pending" });
  assert.deepEqual(plan[11], { code: "DAS-MEI-2026-12", name: "DAS-MEI", dueDate: "2027-01-20", status: "pending" });
  assert.deepEqual(plan[12], { code: "DASN-SIMEI", name: "DASN-SIMEI", dueDate: "2027-05-31", status: "pending" });
});

test("planner derives overdue status from due date instead of always pending", () => {
  const plan = planMeiObligations(2026, "2026-12-11");
  const byCode = new Map(plan.map((o) => [o.code, o]));
  assert.equal(byCode.get("DAS-MEI-2026-10")?.status, "overdue"); // due 2026-11-20
  assert.equal(byCode.get("DAS-MEI-2026-11")?.status, "pending"); // due 2026-12-20
  assert.equal(byCode.get("DASN-SIMEI")?.status, "pending");
});

test("planner skips months before the company opened", () => {
  const plan = planMeiObligations(2026, "2026-01-01", "2026-06-15");
  assert.equal(plan.length, 8); // Jun..Dec DAS + DASN-SIMEI
  assert.equal(plan[0].code, "DAS-MEI-2026-06");
  assert.deepEqual(planMeiObligations(2025, "2026-01-01", "2026-06-15"), []);
});

test("planner rejects invalid year/today/openedAt", () => {
  assert.throws(() => planMeiObligations(2019, "2026-01-01"));
  assert.throws(() => planMeiObligations(2026, "11/12/2026"));
  assert.throws(() => planMeiObligations(2026, "2026-02-30"));
  assert.throws(() => planMeiObligations(2026, "2026-01-01", "not-a-date"));
});

test("alert kinds bucket by days until due (missed days still alert once per bucket)", () => {
  assert.equal(obligationAlertKind("2027-01-11", "2026-12-11"), null); // 31 days
  assert.equal(obligationAlertKind("2027-01-10", "2026-12-11"), "due_in_30d");
  assert.equal(obligationAlertKind("2026-12-19", "2026-12-11"), "due_in_30d"); // 8 days
  assert.equal(obligationAlertKind("2026-12-18", "2026-12-11"), "due_in_7d");
  assert.equal(obligationAlertKind("2026-12-13", "2026-12-11"), "due_in_7d"); // 2 days
  assert.equal(obligationAlertKind("2026-12-12", "2026-12-11"), "due_in_1d");
  assert.equal(obligationAlertKind("2026-12-11", "2026-12-11"), "due_today");
  assert.equal(obligationAlertKind("2026-12-10", "2026-12-11"), "overdue");
});

// --- Executor against an in-memory fake honouring the SQL conflict semantics ---

type Row = Record<string, any>;

class FakeDb {
  companies: Row[] = [];
  obligations: Row[] = [];
  notifications: Row[] = [];
  failCompanyIds = new Set<string>();
  locked = false;

  async connect() { return this; }
  release() {}

  async query(text: string, params: any[] = []): Promise<{ rows: Row[]; rowCount: number }> {
    const sql = text.replace(/\s+/g, " ");
    if (sql.includes("pg_try_advisory_lock")) {
      if (this.locked) return { rows: [{ locked: false }], rowCount: 1 };
      this.locked = true;
      return { rows: [{ locked: true }], rowCount: 1 };
    }
    if (sql.includes("pg_advisory_unlock")) { this.locked = false; return { rows: [], rowCount: 1 }; }
    if (sql.includes("FROM tax_companies") && sql.includes("regime='mei'")) {
      const userId = sql.includes("user_id=$1") ? params[0] : null;
      const rows = this.companies.filter((c) => c.regime === "mei" && (!userId || c.user_id === userId));
      return { rows, rowCount: rows.length };
    }
    if (sql.startsWith("INSERT INTO tax_obligations")) {
      const [id, companyId, code, name, dueDate, status] = params;
      if (this.failCompanyIds.has(companyId)) throw new Error("injected failure");
      if (this.obligations.some((o) => o.company_id === companyId && o.code === code && o.due_date === dueDate)) {
        return { rows: [], rowCount: 0 };
      }
      this.obligations.push({ id, company_id: companyId, code, name, due_date: dueDate, status });
      return { rows: [{ id }], rowCount: 1 };
    }
    if (sql.startsWith("UPDATE tax_obligations")) {
      const today = params[0];
      const userId = sql.includes("c.user_id=$2") ? params[1] : null;
      let n = 0;
      for (const o of this.obligations) {
        const company = this.companies.find((c) => c.id === o.company_id);
        if (o.status === "pending" && o.due_date < today && (!userId || company?.user_id === userId)) {
          o.status = "overdue"; n += 1;
        }
      }
      return { rows: [], rowCount: n };
    }
    if (sql.includes("FROM tax_obligations o JOIN tax_companies")) {
      const horizon = params[0];
      const userId = sql.includes("c.user_id=$2") ? params[1] : null;
      const rows: Row[] = this.obligations
        .filter((o) => ["pending", "overdue"].includes(o.status) && o.due_date <= horizon)
        .map((o) => {
          const c = this.companies.find((x) => x.id === o.company_id)!;
          return { ...o, user_id: c.user_id, legal_name: c.legal_name };
        })
        .filter((r) => !userId || r.user_id === userId)
        .sort((a: Row, b: Row) => String(a.due_date).localeCompare(String(b.due_date)));
      return { rows, rowCount: rows.length };
    }
    if (sql.startsWith("INSERT INTO user_notifications")) {
      const [id, userId, title, body, dedupeKey] = params; const type = "obligation_due";
      if (this.notifications.some((n) => n.user_id === userId && n.dedupe_key === dedupeKey)) {
        return { rows: [], rowCount: 0 };
      }
      this.notifications.push({ id, user_id: userId, type, title, body, dedupe_key: dedupeKey });
      return { rows: [{ id }], rowCount: 1 };
    }
    throw new Error(`unexpected SQL in fake: ${sql.slice(0, 80)}`);
  }
}

function seedMei(db: FakeDb, openedAt: string | null = "2025-01-10") {
  const userId = randomUUID(), companyId = randomUUID();
  db.companies.push({ id: companyId, user_id: userId, legal_name: "MEI Teste", regime: "mei", opened_at: openedAt });
  return { userId, companyId };
}

test("sweep generates calendar + alerts once; running twice duplicates nothing", async () => {
  const db = new FakeDb();
  const { companyId } = seedMei(db);
  const first = await runObligationAutomation(db as any, { today: "2026-12-11" });
  assert.equal(first.status, "ok");
  assert.equal(first.companies, 1);
  // 2025: 12 DAS + DASN; 2026: 12 DAS + DASN
  assert.equal(first.obligationsCreated, 26);
  assert.equal(db.obligations.filter((o) => o.company_id === companyId).length, 26);
  assert.ok(first.alertsCreated > 0);
  const alertsAfterFirst = db.notifications.length;

  const second = await runObligationAutomation(db as any, { today: "2026-12-11" });
  assert.equal(second.obligationsCreated, 0);
  assert.equal(second.alertsCreated, 0);
  assert.equal(second.markedOverdue, 0);
  assert.equal(db.obligations.length, 26);
  assert.equal(db.notifications.length, alertsAfterFirst);
  assert.deepEqual(second.failures, []);
});

test("sweep marks pending past-due as overdue, never touches done, alerts progress by bucket", async () => {
  const db = new FakeDb();
  const { userId, companyId } = seedMei(db);
  db.obligations.push(
    { id: randomUUID(), company_id: companyId, code: "MANUAL-1", name: "Manual", due_date: "2026-12-01", status: "pending" },
    { id: randomUUID(), company_id: companyId, code: "MANUAL-2", name: "Manual", due_date: "2026-12-01", status: "done" },
    { id: randomUUID(), company_id: companyId, code: "MANUAL-3", name: "Manual", due_date: "2026-12-18", status: "pending" },
  );
  const run = await runObligationAutomation(db as any, { today: "2026-12-11", userId });
  assert.equal(run.markedOverdue, 1);
  assert.equal(db.obligations.find((o) => o.code === "MANUAL-1")?.status, "overdue");
  assert.equal(db.obligations.find((o) => o.code === "MANUAL-2")?.status, "done");
  const manual3 = db.obligations.find((o) => o.code === "MANUAL-3")!;
  assert.ok(db.notifications.some((n) => n.dedupe_key === `obligation:${manual3.id}:due_in_7d`));
  assert.ok(!db.notifications.some((n) => n.body.includes("MANUAL-2")));

  // A week later the same obligation reaches the next bucket exactly once.
  await runObligationAutomation(db as any, { today: "2026-12-17", userId });
  await runObligationAutomation(db as any, { today: "2026-12-17", userId });
  assert.equal(db.notifications.filter((n) => n.dedupe_key === `obligation:${manual3.id}:due_in_1d`).length, 1);
});

test("failure in one company is isolated and the next sweep recovers without duplicates", async () => {
  const db = new FakeDb();
  const a = seedMei(db);
  const b = seedMei(db);
  db.failCompanyIds.add(b.companyId);
  const first = await runObligationAutomation(db as any, { today: "2026-12-11" });
  assert.equal(first.failures.length, 1);
  assert.equal(first.failures[0].id, b.companyId);
  assert.equal(db.obligations.filter((o) => o.company_id === a.companyId).length, 26);
  assert.equal(db.obligations.filter((o) => o.company_id === b.companyId).length, 0);

  db.failCompanyIds.clear();
  const recovered = await runObligationAutomation(db as any, { today: "2026-12-11" });
  assert.deepEqual(recovered.failures, []);
  assert.equal(db.obligations.filter((o) => o.company_id === b.companyId).length, 26);
  assert.equal(db.obligations.filter((o) => o.company_id === a.companyId).length, 26);
  const keys = db.notifications.map((n) => `${n.user_id}:${n.dedupe_key}`);
  assert.equal(new Set(keys).size, keys.length);
});

test("concurrent sweep reports busy instead of duplicating work", async () => {
  const db = new FakeDb();
  seedMei(db);
  db.locked = true;
  const run = await runObligationAutomation(db as any, { today: "2026-12-11" });
  assert.equal(run.status, "busy");
  assert.equal(db.obligations.length, 0);
});

// --- Real Postgres (CI): migration + SQL semantics end to end ---

const databaseUrl = process.env.TAX_TEST_DATABASE_URL;

test("integration: sweep is idempotent against real Postgres", { skip: !databaseUrl }, async () => {
  const pool = new pg.Pool({ connectionString: databaseUrl });
  const userId = randomUUID(), companyId = randomUUID();
  try {
    await pool.query("INSERT INTO app_users (id,email,password_hash) VALUES ($1,$2,'not-used')", [userId, `obligation-automation-${userId}@example.test`]);
    await pool.query(
      "INSERT INTO tax_companies (id,user_id,legal_name,regime,opened_at) VALUES ($1,$2,'MEI Automação','mei','2025-01-10')",
      [companyId, userId],
    );
    const first = await runObligationAutomation(pool as any, { today: "2026-12-11", userId });
    assert.equal(first.status, "ok");
    assert.equal(first.obligationsCreated, 26);
    assert.ok(first.alertsCreated > 0);

    const second = await runObligationAutomation(pool as any, { today: "2026-12-11", userId });
    assert.equal(second.obligationsCreated, 0);
    assert.equal(second.alertsCreated, 0);
    assert.equal(second.markedOverdue, 0);

    const counts = await pool.query(
      `SELECT (SELECT COUNT(*)::int FROM tax_obligations WHERE company_id=$1) obligations,
              (SELECT COUNT(*)::int FROM tax_obligations WHERE company_id=$1 AND status='overdue') overdue,
              (SELECT COUNT(*)::int FROM user_notifications WHERE user_id=$2 AND dedupe_key IS NOT NULL) alerts`,
      [companyId, userId],
    );
    assert.equal(counts.rows[0].obligations, 26);
    assert.ok(counts.rows[0].overdue > 0);
    assert.equal(counts.rows[0].alerts, first.alertsCreated);
  } finally {
    await pool.query("DELETE FROM tax_companies WHERE id=$1", [companyId]).catch(() => {});
    await pool.query("DELETE FROM app_users WHERE id=$1", [userId]).catch(() => {});
    await pool.end();
  }
});
