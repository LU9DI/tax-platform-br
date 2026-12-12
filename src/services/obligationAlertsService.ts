// Spec 137 — endpoint de alertas de obrigações (fatia de leitura).
// Mapeia linhas já persistidas de tax_obligations para o módulo puro da
// spec 135. Nenhum prazo/regra é inventado: due_date vem do banco,
// referenceDate/windowDays vêm explícitos do chamador (sem "hoje" implícito
// nem janela padrão). Envio (spec 136) e UI seguem fatia própria + gate.
import { alertasObrigacoes, MAX_OBLIGATIONS, type ObligationAlertsResult } from "../domain/alertasObrigacoes.js";
import { parseCivilDateValue } from "../domain/civilDate.js";

export interface ObligationRow {
  id: string;
  name: string;
  due_date: string; // YYYY-MM-DD via to_char na query (sem fuso)
  status: string; // pending|done|overdue (CHECK do schema)
}

export function parseAlertsQuery(query: Record<string, unknown>): { referenceDate: string; alertWindowDays: number } {
  const keys = Object.keys(query);
  if (keys.length !== 2 || !keys.includes("referenceDate") || !keys.includes("windowDays"))
    throw new TypeError("invalid query: expected exactly referenceDate,windowDays");
  const { referenceDate, windowDays } = query;
  if (typeof referenceDate !== "string") throw new TypeError("invalid referenceDate: expected string");
  parseCivilDateValue(referenceDate); // RangeError se não for data civil válida
  if (typeof windowDays !== "string" || !/^(0|[1-9]\d*)$/.test(windowDays))
    throw new TypeError("invalid windowDays: expected integer string (no default)");
  const alertWindowDays = Number(windowDays);
  if (alertWindowDays > 365) throw new RangeError("invalid windowDays: expected 0..365");
  return { referenceDate, alertWindowDays };
}

export function buildObligationAlerts(
  rows: readonly ObligationRow[],
  referenceDate: string,
  alertWindowDays: number,
): ObligationAlertsResult {
  if (rows.length > MAX_OBLIGATIONS)
    throw new RangeError(`too many obligations: above ${MAX_OBLIGATIONS}`);
  const obligations = rows.map((r, i) => {
    if (r.status !== "pending" && r.status !== "done" && r.status !== "overdue")
      throw new TypeError(`invalid stored status at row ${i}: ${String(r.status)}`);
    return {
      id: r.id,
      title: typeof r.name === "string" ? r.name.trim() : r.name,
      dueDate: r.due_date,
      status: (r.status === "done" ? "concluida" : "pendente") as "pendente" | "concluida",
    };
  });
  return alertasObrigacoes({ obligations, referenceDate, alertWindowDays });
}
