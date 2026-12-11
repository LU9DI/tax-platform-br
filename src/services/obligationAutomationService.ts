import { randomUUID } from "node:crypto";

/**
 * Automatic obligation calendar sweep (specs/015-automacao-total).
 *
 * No manual step in the main flow: MEI calendars are generated, past-due
 * obligations flip to `overdue`, and due-date alerts are created as internal
 * notifications. Every write is idempotent (unique obligation key +
 * notification dedupe key), so re-running the sweep — after a failure, a
 * restart, or a concurrent instance — completes missing work without
 * duplicating anything. Humans only handle the reported failures.
 *
 * Codes/due dates mirror the pre-existing manual `generate-mei` route
 * exactly; no new fiscal rule is introduced here.
 */

export interface PlannedObligation {
  code: string;
  name: string;
  dueDate: string;
  status: "pending" | "overdue";
}

export type ObligationAlertKind =
  | "due_in_30d"
  | "due_in_7d"
  | "due_in_1d"
  | "due_today"
  | "overdue";

export interface ObligationAutomationFailure {
  scope: "company" | "alert";
  id: string;
  error: string;
}

export interface ObligationAutomationResult {
  status: "ok" | "busy";
  today: string;
  companies: number;
  obligationsCreated: number;
  markedOverdue: number;
  alertsCreated: number;
  failures: ObligationAutomationFailure[];
}

interface QueryResult {
  rows: any[];
  rowCount: number | null;
}

export interface ObligationAutomationDb {
  query(text: string, params?: unknown[]): Promise<QueryResult>;
  connect?: () => Promise<ObligationAutomationDb & { release?: () => void }>;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;
export const ALERT_HORIZON_DAYS = 30;

function parseDate(value: string, label: string): number {
  if (!DATE.test(value)) throw new Error(`invalid ${label}: expected YYYY-MM-DD`);
  const ms = Date.parse(`${value}T00:00:00Z`);
  if (Number.isNaN(ms) || new Date(ms).toISOString().slice(0, 10) !== value) {
    throw new Error(`invalid ${label}: not a real calendar date`);
  }
  return ms;
}

/** Calendar date in America/Sao_Paulo, so due dates flip at local midnight. */
export function todayInSaoPaulo(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/**
 * MEI calendar for one reference year, identical to the manual route:
 * DAS-MEI-YYYY-MM due on day 20 of the following month and DASN-SIMEI due
 * May 31 of the following year. Months before `openedAt` are skipped.
 */
export function planMeiObligations(
  year: number,
  today: string,
  openedAt?: string | null,
): PlannedObligation[] {
  if (!Number.isInteger(year) || year < 2020 || year > 2100) {
    throw new Error("invalid year");
  }
  parseDate(today, "today");
  const openedMonth = openedAt ? openedAt.slice(0, 7) : null;
  if (openedAt) parseDate(openedAt.slice(0, 10), "openedAt");

  const plan: PlannedObligation[] = [];
  for (let month = 1; month <= 12; month += 1) {
    const reference = `${year}-${String(month).padStart(2, "0")}`;
    if (openedMonth && reference < openedMonth) continue;
    const dueDate = new Date(Date.UTC(year, month, 20)).toISOString().slice(0, 10);
    plan.push({
      code: `DAS-MEI-${reference}`,
      name: "DAS-MEI",
      dueDate,
      status: dueDate < today ? "overdue" : "pending",
    });
  }
  if (!openedMonth || openedMonth <= `${year}-12`) {
    const dueDate = new Date(Date.UTC(year + 1, 4, 31)).toISOString().slice(0, 10);
    plan.push({
      code: "DASN-SIMEI",
      name: "DASN-SIMEI",
      dueDate,
      status: dueDate < today ? "overdue" : "pending",
    });
  }
  return plan;
}

/**
 * Alert bucket for a due date. Buckets (not exact days) so a sweep that was
 * down for a few days still alerts once per bucket when it recovers.
 */
export function obligationAlertKind(
  dueDate: string,
  today: string,
): ObligationAlertKind | null {
  const days = Math.round((parseDate(dueDate, "dueDate") - parseDate(today, "today")) / DAY_MS);
  if (days < 0) return "overdue";
  if (days === 0) return "due_today";
  if (days === 1) return "due_in_1d";
  if (days <= 7) return "due_in_7d";
  if (days <= ALERT_HORIZON_DAYS) return "due_in_30d";
  return null;
}

function isoWeekKey(date: string): string {
  const ms = parseDate(date, "date");
  const d = new Date(ms);
  const day = (d.getUTCDay() + 6) % 7; // Monday = 0
  d.setUTCDate(d.getUTCDate() - day + 3); // Thursday of this week
  const year = d.getUTCFullYear();
  const week = Math.ceil(((d.getTime() - Date.UTC(year, 0, 1)) / DAY_MS + 1) / 7);
  return `${year}-W${String(week).padStart(2, "0")}`;
}

const ALERT_TEXT: Record<ObligationAlertKind, string> = {
  due_in_30d: "vence em até 30 dias",
  due_in_7d: "vence em até 7 dias",
  due_in_1d: "vence amanhã",
  due_today: "vence hoje",
  overdue: "está vencida",
};

const boundedLimit = (value: number | undefined, fallback: number) =>
  Number.isInteger(value) && (value as number) >= 1
    ? Math.min(value as number, 1000)
    : fallback;

export async function runObligationAutomation(
  db: ObligationAutomationDb,
  options: { today?: string; userId?: string; limit?: number } = {},
): Promise<ObligationAutomationResult> {
  const today = options.today ?? todayInSaoPaulo();
  parseDate(today, "today");
  const result: ObligationAutomationResult = {
    status: "ok",
    today,
    companies: 0,
    obligationsCreated: 0,
    markedOverdue: 0,
    alertsCreated: 0,
    failures: [],
  };

  // Session advisory lock: concurrent instances/sweeps never duplicate work.
  const client = db.connect ? await db.connect() : db;
  let locked = false;
  try {
    if (db.connect) {
      const lock = await client.query(
        "SELECT pg_try_advisory_lock(hashtext($1)) AS locked",
        ["obligation-automation"],
      );
      locked = Boolean(lock.rows[0]?.locked);
      if (!locked) return { ...result, status: "busy" };
    }

    const limit = boundedLimit(options.limit, 500);
    const companies = await client.query(
      options.userId
        ? "SELECT id,user_id,legal_name,opened_at FROM tax_companies WHERE regime='mei' AND user_id=$1 ORDER BY created_at LIMIT $2"
        : "SELECT id,user_id,legal_name,opened_at FROM tax_companies WHERE regime='mei' ORDER BY created_at LIMIT $1",
      options.userId ? [options.userId, limit] : [limit],
    );
    result.companies = companies.rows.length;

    // Current + previous year: recovers year rollover and first-ever runs.
    const currentYear = Number(today.slice(0, 4));
    for (const company of companies.rows) {
      try {
        const openedAt = company.opened_at
          ? new Date(company.opened_at).toISOString().slice(0, 10)
          : null;
        for (const year of [currentYear - 1, currentYear]) {
          for (const obligation of planMeiObligations(year, today, openedAt)) {
            const inserted = await client.query(
              "INSERT INTO tax_obligations (id,company_id,code,name,due_date,status) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT(company_id,code,due_date) DO NOTHING RETURNING id",
              [randomUUID(), company.id, obligation.code, obligation.name, obligation.dueDate, obligation.status],
            );
            if (inserted.rowCount) result.obligationsCreated += 1;
          }
        }
      } catch (error) {
        // Isolated per company: the next sweep retries and completes it.
        result.failures.push({
          scope: "company",
          id: String(company.id),
          error: error instanceof Error ? error.message : "obligation generation failed",
        });
      }
    }

    const overdue = await client.query(
      options.userId
        ? "UPDATE tax_obligations o SET status='overdue' FROM tax_companies c WHERE o.company_id=c.id AND c.user_id=$2 AND o.status='pending' AND o.due_date<$1::date"
        : "UPDATE tax_obligations o SET status='overdue' FROM tax_companies c WHERE o.company_id=c.id AND o.status='pending' AND o.due_date<$1::date",
      options.userId ? [today, options.userId] : [today],
    );
    result.markedOverdue = overdue.rowCount ?? 0;

    const horizon = new Date(parseDate(today, "today") + ALERT_HORIZON_DAYS * DAY_MS)
      .toISOString()
      .slice(0, 10);
    const candidates = await client.query(
      options.userId
        ? "SELECT o.id,o.company_id,o.code,o.name,o.due_date,c.user_id,c.legal_name FROM tax_obligations o JOIN tax_companies c ON c.id=o.company_id WHERE c.user_id=$2 AND o.status IN ('pending','overdue') AND o.due_date<=$1::date ORDER BY o.due_date LIMIT 1000"
        : "SELECT o.id,o.company_id,o.code,o.name,o.due_date,c.user_id,c.legal_name FROM tax_obligations o JOIN tax_companies c ON c.id=o.company_id WHERE o.status IN ('pending','overdue') AND o.due_date<=$1::date ORDER BY o.due_date LIMIT 1000",
      options.userId ? [horizon, options.userId] : [horizon],
    );

    for (const row of candidates.rows) {
      try {
        const dueDate = new Date(row.due_date).toISOString().slice(0, 10);
        const kind = obligationAlertKind(dueDate, today);
        if (!kind) continue;
        // Overdue re-alerts at most once per ISO week; other buckets once ever.
        const dedupeKey =
          kind === "overdue"
            ? `obligation:${row.id}:overdue:${isoWeekKey(today)}`
            : `obligation:${row.id}:${kind}`;
        const inserted = await client.query(
          "INSERT INTO user_notifications (id,user_id,type,title,body,dedupe_key) VALUES ($1,$2,'obligation_due',$3,$4,$5) ON CONFLICT(user_id,dedupe_key) WHERE dedupe_key IS NOT NULL DO NOTHING RETURNING id",
          [
            randomUUID(),
            row.user_id,
            `Obrigação ${ALERT_TEXT[kind]}: ${row.name}`,
            `${row.code} (${row.legal_name}) ${ALERT_TEXT[kind]} — vencimento em ${dueDate}.`,
            dedupeKey,
          ],
        );
        if (inserted.rowCount) result.alertsCreated += 1;
      } catch (error) {
        result.failures.push({
          scope: "alert",
          id: String(row.id),
          error: error instanceof Error ? error.message : "obligation alert failed",
        });
      }
    }

    return result;
  } finally {
    if (locked) {
      await client
        .query("SELECT pg_advisory_unlock(hashtext($1))", ["obligation-automation"])
        .catch(() => {});
    }
    (client as { release?: () => void }).release?.();
  }
}

/**
 * In-process daily scheduler: first sweep shortly after boot (recovery),
 * then every 24h. No paid scheduler and no new cron auth surface; the
 * advisory lock makes extra instances harmless. Kill-switch:
 * OBLIGATION_AUTOMATION_DISABLED=1.
 */
export function startObligationAutomationScheduler(
  db: ObligationAutomationDb,
  env: NodeJS.ProcessEnv = process.env,
): NodeJS.Timeout | null {
  if (["1", "true"].includes(String(env.OBLIGATION_AUTOMATION_DISABLED || "").toLowerCase())) {
    return null;
  }
  const run = async () => {
    try {
      const result = await runObligationAutomation(db);
      console.log(JSON.stringify({ event: "obligation_automation.sweep", ...result }));
    } catch (error) {
      // Next tick retries; the sweep is idempotent.
      console.error(
        JSON.stringify({
          event: "obligation_automation.failed",
          error: error instanceof Error ? error.message : "unknown error",
        }),
      );
    }
  };
  const initial = setTimeout(run, 60_000);
  initial.unref();
  const timer = setInterval(run, 24 * 60 * 60 * 1000);
  timer.unref();
  return timer;
}
