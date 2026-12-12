// Spec 143 — transição de estado da outbox de alertas (módulo puro).
// Decide, a partir do desfecho declarado de uma tentativa de despacho sobre
// uma entrada da spec 142, o próximo estado: enviada, reagendada com backoff
// exponencial determinístico (sem jitter) ou morta (dead). Não envia nada,
// não conhece provedor, não persiste, não lê relógio (o instante é declarado
// pelo chamador) e não aceita texto de erro do provedor — só o enum de
// desfecho, para não vazar dado pessoal em log/outbox.
import type { AlertNotificationChannel } from "./planoNotificacaoAlertas.js";

export type AlertDispatchOutcome = "sent" | "transient_failure" | "permanent_failure";
export interface AlertDispatchEntryState {
  dispatchKey: string; // chave idempotente da spec 142, preservada
  channel: AlertNotificationChannel;
  status: "queued" | "retry_scheduled"; // só entrada pendente pode tentar
}
export interface AlertRetryPolicy {
  maxAttempts: number; // total de tentativas, 1..10
  baseDelaySeconds: number; // atraso após a 1ª falha transitória, 1..86400
  maxDelaySeconds: number; // teto do backoff, base..604800
}
export interface AlertDispatchTransitionInput {
  entry: AlertDispatchEntryState;
  outcome: AlertDispatchOutcome; // desfecho da tentativa recém-concluída
  attempt: number; // número da tentativa recém-concluída, 1-based
  nowIso: string; // instante declarado, ISO UTC estrito (...Z)
  policy: AlertRetryPolicy;
}
export interface AlertDispatchTransition {
  dispatchKey: string;
  channel: AlertNotificationChannel;
  status: "sent" | "retry_scheduled" | "dead";
  attempt: number;
  delaySeconds: number | null; // null fora de retry_scheduled
  nextAttemptAtIso: string | null; // null fora de retry_scheduled
}
const INPUT_KEYS = ["entry", "outcome", "attempt", "nowIso", "policy"];
const ENTRY_KEYS = ["dispatchKey", "channel", "status"];
const POLICY_KEYS = ["maxAttempts", "baseDelaySeconds", "maxDelaySeconds"];

function exactKeys(obj: object, keys: string[], name: string): void {
  const actual = Object.keys(obj);
  if (actual.length !== keys.length || keys.some((k) => !actual.includes(k)))
    throw new TypeError(`invalid ${name}: expected exactly ${keys.join(",")}`);
}
function isRecord(v: unknown): v is Record<string, unknown> {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}
function intIn(value: unknown, name: string, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isInteger(value))
    throw new TypeError(`invalid ${name}: expected integer`);
  if (value < min || value > max)
    throw new RangeError(`invalid ${name}: expected ${min}..${max}`);
  return value;
}

export function transicaoDespachoAlertas(
  input: AlertDispatchTransitionInput,
): AlertDispatchTransition {
  if (!isRecord(input)) throw new TypeError("invalid input: expected object");
  exactKeys(input, INPUT_KEYS, "input");
  const { entry, outcome, attempt, nowIso, policy } = input;
  if (!isRecord(entry)) throw new TypeError("invalid entry: expected object");
  exactKeys(entry, ENTRY_KEYS, "entry");
  if (typeof entry.dispatchKey !== "string" || entry.dispatchKey.length === 0 ||
      entry.dispatchKey.length > 5000 || /[\u0000-\u001f\u007f]/.test(entry.dispatchKey))
    throw new RangeError("invalid entry.dispatchKey");
  if (entry.channel !== "email" && entry.channel !== "push" && entry.channel !== "in_app")
    throw new TypeError("invalid entry.channel: expected email|push|in_app");
  if (entry.status !== "queued" && entry.status !== "retry_scheduled")
    throw new TypeError("invalid entry.status: expected queued|retry_scheduled");
  if (outcome !== "sent" && outcome !== "transient_failure" && outcome !== "permanent_failure")
    throw new TypeError("invalid outcome: expected sent|transient_failure|permanent_failure");
  if (!isRecord(policy)) throw new TypeError("invalid policy: expected object");
  exactKeys(policy, POLICY_KEYS, "policy");
  const maxAttempts = intIn(policy.maxAttempts, "policy.maxAttempts", 1, 10);
  const base = intIn(policy.baseDelaySeconds, "policy.baseDelaySeconds", 1, 86_400);
  const cap = intIn(policy.maxDelaySeconds, "policy.maxDelaySeconds", 1, 604_800);
  if (cap < base) throw new RangeError("invalid policy.maxDelaySeconds: below baseDelaySeconds");
  const attemptN = intIn(attempt, "attempt", 1, maxAttempts);
  if (typeof nowIso !== "string" ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/.test(nowIso))
    throw new RangeError("invalid nowIso: expected ISO UTC ...Z");
  const now = new Date(nowIso);
  // Roundtrip: rejeita data inexistente (ex.: 30/02) que o parser rolaria.
  const canonical = nowIso.includes(".") ? nowIso : nowIso.replace("Z", ".000Z");
  if (Number.isNaN(now.getTime()) || now.toISOString() !== canonical)
    throw new RangeError("invalid nowIso: nonexistent instant");

  const baseOut = { dispatchKey: entry.dispatchKey, channel: entry.channel, attempt: attemptN };
  if (outcome === "sent")
    return { ...baseOut, status: "sent", delaySeconds: null, nextAttemptAtIso: null };
  if (outcome === "permanent_failure" || attemptN >= maxAttempts)
    return { ...baseOut, status: "dead", delaySeconds: null, nextAttemptAtIso: null };
  const delaySeconds = Math.min(cap, base * 2 ** (attemptN - 1));
  return {
    ...baseOut,
    status: "retry_scheduled",
    delaySeconds,
    nextAttemptAtIso: new Date(now.getTime() + delaySeconds * 1000).toISOString(),
  };
}
