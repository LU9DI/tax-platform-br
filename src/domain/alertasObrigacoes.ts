// Spec 135 — alertas de obrigações (módulo puro, determinístico).
// Classifica obrigações JÁ declaradas (vencimento informado pelo chamador,
// vindo do calendário/regras versionadas) em relação a uma data de
// referência explícita. Nenhum prazo, feriado, multa ou regra fiscal é
// inventado ou inferido aqui; envio de alerta (e-mail/push) e uso real
// seguem fatia própria + gate V-01..V-06.
import { civilDaysBetween, parseCivilDateValue } from "./civilDate.js";

export type ObligationStatus = "pendente" | "concluida";
export type ObligationAlertLevel = "vencida" | "hoje" | "proxima" | "futura" | "concluida";

export interface ObligationInput {
  id: string;
  title: string;
  dueDate: string; // YYYY-MM-DD civil válida, informada pelo chamador
  status: ObligationStatus;
}
export interface ObligationAlertsInput {
  obligations: readonly ObligationInput[];
  referenceDate: string; // YYYY-MM-DD; sem "hoje" implícito
  alertWindowDays: number; // inteiro 0..365, sem padrão
}
export interface ObligationAlert {
  id: string;
  title: string;
  dueDate: string;
  status: ObligationStatus;
  level: ObligationAlertLevel;
  daysUntilDue: number; // negativo = dias de atraso (pendente)
}
export interface ObligationAlertsResult {
  referenceDate: string;
  alertWindowDays: number;
  alerts: ObligationAlert[]; // só vencida/hoje/proxima, ordenadas
  counts: Record<ObligationAlertLevel, number>;
  nextDueDate: string | null; // menor vencimento pendente >= referência
}
export const MAX_OBLIGATIONS = 10_000;
export const MAX_ALERT_WINDOW_DAYS = 365;
const INPUT_KEYS = ["obligations", "referenceDate", "alertWindowDays"];
const OBLIGATION_KEYS = ["id", "title", "dueDate", "status"];
const LEVEL_ORDER: Record<ObligationAlertLevel, number> = {
  vencida: 0, hoje: 1, proxima: 2, futura: 3, concluida: 4,
};

function exactKeys(obj: object, keys: string[], name: string): void {
  const actual = Object.keys(obj);
  if (actual.length !== keys.length || keys.some((k) => !actual.includes(k)))
    throw new TypeError(`invalid ${name}: expected exactly ${keys.join(",")}`);
}
function text(value: unknown, name: string): string {
  if (typeof value !== "string") throw new TypeError(`invalid ${name}: expected string`);
  if (value.length === 0) throw new RangeError(`invalid ${name}: empty`);
  if (value.length > 500) throw new RangeError(`invalid ${name}: above 500 chars`);
  if (value !== value.trim()) throw new RangeError(`invalid ${name}: leading/trailing space`);
  if (/[\u0000-\u001f\u007f]/.test(value)) throw new RangeError(`invalid ${name}: control character`);
  return value;
}

export function alertasObrigacoes(input: ObligationAlertsInput): ObligationAlertsResult {
  if (input === null || typeof input !== "object" || Array.isArray(input))
    throw new TypeError("invalid input: expected object");
  exactKeys(input, INPUT_KEYS, "input");
  const { obligations, referenceDate, alertWindowDays } = input;
  if (!Array.isArray(obligations)) throw new TypeError("invalid obligations: expected array");
  if (obligations.length > MAX_OBLIGATIONS)
    throw new RangeError(`invalid obligations: above ${MAX_OBLIGATIONS}`);
  parseCivilDateValue(referenceDate);
  if (typeof alertWindowDays !== "number" || !Number.isInteger(alertWindowDays))
    throw new TypeError("invalid alertWindowDays: expected integer (no default)");
  if (alertWindowDays < 0 || alertWindowDays > MAX_ALERT_WINDOW_DAYS)
    throw new RangeError(`invalid alertWindowDays: expected 0..${MAX_ALERT_WINDOW_DAYS}`);

  const seen = new Set<string>();
  const classified: ObligationAlert[] = obligations.map((o, i) => {
    if (o === null || typeof o !== "object" || Array.isArray(o))
      throw new TypeError(`invalid obligations[${i}]`);
    exactKeys(o, OBLIGATION_KEYS, `obligations[${i}]`);
    const id = text(o.id, `obligations[${i}].id`);
    const title = text(o.title, `obligations[${i}].title`);
    parseCivilDateValue(o.dueDate);
    if (o.status !== "pendente" && o.status !== "concluida")
      throw new TypeError(`invalid obligations[${i}].status: expected pendente|concluida`);
    if (seen.has(id)) throw new RangeError(`invalid obligations: duplicate id ${id}`);
    seen.add(id);
    const days = civilDaysBetween(referenceDate, o.dueDate);
    if (days > 100_000n || days < -100_000n)
      throw new RangeError(`invalid obligations[${i}].dueDate: implausibly far from referenceDate`);
    const daysUntilDue = Number(days);
    const level: ObligationAlertLevel =
      o.status === "concluida" ? "concluida"
      : daysUntilDue < 0 ? "vencida"
      : daysUntilDue === 0 ? "hoje"
      : daysUntilDue <= alertWindowDays ? "proxima"
      : "futura";
    return { id, title, dueDate: o.dueDate, status: o.status, level, daysUntilDue };
  });

  const counts: Record<ObligationAlertLevel, number> = {
    vencida: 0, hoje: 0, proxima: 0, futura: 0, concluida: 0,
  };
  for (const a of classified) counts[a.level]++;

  // Determinístico: nível, vencimento, título, id — independente da entrada.
  const alerts = classified
    .filter((a) => a.level === "vencida" || a.level === "hoje" || a.level === "proxima")
    .sort((a, b) =>
      LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level] ||
      (a.dueDate < b.dueDate ? -1 : a.dueDate > b.dueDate ? 1 : 0) ||
      (a.title < b.title ? -1 : a.title > b.title ? 1 : 0) ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

  const upcoming = classified
    .filter((a) => a.status === "pendente" && a.daysUntilDue >= 0)
    .map((a) => a.dueDate)
    .sort();
  return {
    referenceDate, alertWindowDays, alerts, counts,
    nextDueDate: upcoming[0] ?? null,
  };
}
