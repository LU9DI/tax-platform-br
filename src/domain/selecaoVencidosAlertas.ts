// Spec 144 — seleção de vencidos da outbox de alertas (módulo puro).
// Decide, a partir das entradas declaradas (specs 142/143), do instante
// declarado e de um limite de lote, quais entradas estão vencidas para a
// próxima tentativa. Não envia, não persiste, não lê relógio e não faz
// claim/lock — persistir o claim é fatia própria, com auth/isolamento.
import type { AlertNotificationChannel } from "./planoNotificacaoAlertas.js";

export type AlertOutboxStatus = "queued" | "retry_scheduled" | "sent" | "dead";
export interface AlertOutboxEntry {
  dispatchKey: string; // chave idempotente da spec 142, única no lote
  channel: AlertNotificationChannel;
  status: AlertOutboxStatus;
  attempt: number; // tentativas já concluídas: 0 em queued, 1..10 nas demais
  nextAttemptAtIso: string | null; // só retry_scheduled tem instante
}
export interface AlertDueSelectionInput {
  entries: AlertOutboxEntry[];
  nowIso: string; // instante declarado, ISO UTC estrito (...Z)
  limit: number; // tamanho máximo do lote, 1..100
}
export interface AlertDueSelection {
  selected: AlertOutboxEntry[]; // vencidas, em ordem determinística
  counts: {
    total: number;
    due: number; // vencidas antes do limite
    selected: number;
    deferredDue: number; // vencidas além do limite (próximo lote)
    future: number; // retry_scheduled ainda não vencida
    final: number; // sent/dead, nunca selecionadas
  };
}
const INPUT_KEYS = ["entries", "nowIso", "limit"];
const ENTRY_KEYS = ["dispatchKey", "channel", "status", "attempt", "nextAttemptAtIso"];

function exactKeys(obj: object, keys: string[], name: string): void {
  const actual = Object.keys(obj);
  if (actual.length !== keys.length || keys.some((k) => !actual.includes(k)))
    throw new TypeError(`invalid ${name}: expected exactly ${keys.join(",")}`);
}
function isRecord(v: unknown): v is Record<string, unknown> {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}
function parseIso(value: unknown, name: string): number {
  if (typeof value !== "string" ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/.test(value))
    throw new RangeError(`invalid ${name}: expected ISO UTC ...Z`);
  const ms = new Date(value).getTime();
  const canonical = value.includes(".") ? value : value.replace("Z", ".000Z");
  if (Number.isNaN(ms) || new Date(ms).toISOString() !== canonical)
    throw new RangeError(`invalid ${name}: nonexistent instant`);
  return ms;
}

export function selecaoVencidosAlertas(
  input: AlertDueSelectionInput,
): AlertDueSelection {
  if (!isRecord(input)) throw new TypeError("invalid input: expected object");
  exactKeys(input, INPUT_KEYS, "input");
  const { entries, nowIso, limit } = input;
  if (!Array.isArray(entries) || entries.length > 1000)
    throw new RangeError("invalid entries: expected array of at most 1000");
  if (typeof limit !== "number" || !Number.isInteger(limit))
    throw new TypeError("invalid limit: expected integer");
  if (limit < 1 || limit > 100) throw new RangeError("invalid limit: expected 1..100");
  const now = parseIso(nowIso, "nowIso");

  const seen = new Set<string>();
  const due: { entry: AlertOutboxEntry; rank: number; at: number }[] = [];
  let future = 0;
  let final = 0;
  for (const raw of entries) {
    if (!isRecord(raw)) throw new TypeError("invalid entry: expected object");
    exactKeys(raw, ENTRY_KEYS, "entry");
    const { dispatchKey, channel, status, attempt, nextAttemptAtIso } = raw;
    if (typeof dispatchKey !== "string" || dispatchKey.length === 0 ||
        dispatchKey.length > 5000 || /[\u0000-\u001f\u007f]/.test(dispatchKey))
      throw new RangeError("invalid entry.dispatchKey");
    if (seen.has(dispatchKey))
      throw new RangeError("invalid entries: duplicate dispatchKey");
    seen.add(dispatchKey);
    if (channel !== "email" && channel !== "push" && channel !== "in_app")
      throw new TypeError("invalid entry.channel: expected email|push|in_app");
    if (status !== "queued" && status !== "retry_scheduled" &&
        status !== "sent" && status !== "dead")
      throw new TypeError("invalid entry.status");
    if (typeof attempt !== "number" || !Number.isInteger(attempt))
      throw new TypeError("invalid entry.attempt: expected integer");
    // Consistência com 142/143: queued nunca tentou e não tem instante;
    // retry_scheduled tentou e tem instante; final tentou e não reagenda.
    if (status === "queued") {
      if (attempt !== 0 || nextAttemptAtIso !== null)
        throw new RangeError("invalid queued entry: attempt 0, nextAttemptAtIso null");
    } else if (status === "retry_scheduled") {
      if (attempt < 1 || attempt > 9)
        throw new RangeError("invalid retry_scheduled entry.attempt: expected 1..9");
      parseIso(nextAttemptAtIso, "entry.nextAttemptAtIso");
    } else {
      if (attempt < 1 || attempt > 10 || nextAttemptAtIso !== null)
        throw new RangeError("invalid final entry: attempt 1..10, nextAttemptAtIso null");
    }
    const entry: AlertOutboxEntry = {
      dispatchKey, channel, status, attempt,
      nextAttemptAtIso: nextAttemptAtIso as string | null,
    };
    if (status === "sent" || status === "dead") final++;
    else if (status === "queued") due.push({ entry, rank: 1, at: now });
    else {
      const at = parseIso(nextAttemptAtIso, "entry.nextAttemptAtIso");
      if (at <= now) due.push({ entry, rank: 0, at });
      else future++;
    }
  }
  // Determinístico e independente da ordem de entrada: retentativas
  // vencidas primeiro (mais antiga antes), depois queued; desempate pela
  // dispatchKey. Entrada nunca mutada (cópias novas na saída).
  due.sort((a, b) => a.rank - b.rank || a.at - b.at ||
    (a.entry.dispatchKey < b.entry.dispatchKey ? -1 : 1));
  const selected = due.slice(0, limit).map((d) => ({ ...d.entry }));
  return {
    selected,
    counts: {
      total: entries.length,
      due: due.length,
      selected: selected.length,
      deferredDue: due.length - selected.length,
      future,
      final,
    },
  };
}
