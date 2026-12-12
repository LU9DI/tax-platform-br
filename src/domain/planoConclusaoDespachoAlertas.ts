// Spec 147 — plano de conclusão de despacho da outbox (módulo puro).
// Fecha o ciclo 142–146: só o dono de lease ainda ativo pode concluir uma
// tentativa (aplicando a transição da 143) e o claim é liberado junto, de
// forma atômica na persistência futura. Worker zumbi — lease expirado,
// inclusive na fronteira, ou claim já reclamado por outro — não conclui:
// o desfecho dele é descartado (skip), nunca sobrescreve o estado de quem
// reclamou. Retry concluído libera o claim; a próxima tentativa só volta
// via seleção de vencidos (144) + novo claim (145). Não persiste, não
// envia, não conhece provedor, não lê relógio.
import type { AlertClaim } from "./planoClaimAlertas.js";
import {
  transicaoDespachoAlertas,
  type AlertDispatchEntryState,
  type AlertDispatchOutcome,
  type AlertDispatchTransition,
  type AlertRetryPolicy,
} from "./transicaoDespachoAlertas.js";

export interface AlertDispatchCompletion {
  entry: AlertDispatchEntryState;
  outcome: AlertDispatchOutcome; // desfecho declarado, sem texto do provedor
  attempt: number; // tentativa recém-concluída, 1-based
}
export interface AlertDispatchCompletionInput {
  completions: AlertDispatchCompletion[]; // até 100, chave única, ordem preservada
  existingClaims: AlertClaim[]; // claims declarados, até 1000, chave única
  workerId: string; // worker declarante, sem padrão
  nowIso: string; // instante declarado, ISO UTC estrito (...Z)
  policy: AlertRetryPolicy; // política de retentativa da 143, sem padrão
}
export interface AlertDispatchCompletionPlan {
  completed: AlertDispatchTransition[]; // transições da 143, na ordem pedida
  releasedKeys: string[]; // claims a liberar junto com cada conclusão
  skipped: { dispatchKey: string; reason: "not_held" | "not_owner" | "expired" }[];
  counts: { requested: number; completed: number; released: number; skipped: number };
}
const INPUT_KEYS = ["completions", "existingClaims", "workerId", "nowIso", "policy"];
const COMPLETION_KEYS = ["entry", "outcome", "attempt"];
const ENTRY_KEYS = ["dispatchKey", "channel", "status"];
const CLAIM_KEYS = ["dispatchKey", "workerId", "claimedAtIso", "expiresAtIso"];
const POLICY_KEYS = ["maxAttempts", "baseDelaySeconds", "maxDelaySeconds"];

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
function validId(value: unknown, name: string, max: number): string {
  if (typeof value !== "string" || value.length === 0 ||
      value.length > max || /[\u0000-\u001f\u007f]/.test(value))
    throw new RangeError(`invalid ${name}`);
  return value;
}
function intIn(value: unknown, name: string, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isInteger(value))
    throw new TypeError(`invalid ${name}: expected integer`);
  if (value < min || value > max)
    throw new RangeError(`invalid ${name}: expected ${min}..${max}`);
  return value;
}

export function planoConclusaoDespachoAlertas(
  input: AlertDispatchCompletionInput,
): AlertDispatchCompletionPlan {
  if (!isRecord(input)) throw new TypeError("invalid input: expected object");
  exactKeys(input, INPUT_KEYS, "input");
  const { completions, existingClaims, workerId, nowIso, policy } = input;
  if (!Array.isArray(completions) || completions.length > 100)
    throw new RangeError("invalid completions: expected array of at most 100");
  if (!Array.isArray(existingClaims) || existingClaims.length > 1000)
    throw new RangeError("invalid existingClaims: expected array of at most 1000");
  validId(workerId, "workerId", 200);
  const now = parseIso(nowIso, "nowIso");
  if (!isRecord(policy)) throw new TypeError("invalid policy: expected object");
  exactKeys(policy, POLICY_KEYS, "policy");
  const maxAttempts = intIn(policy.maxAttempts, "policy.maxAttempts", 1, 10);
  const base = intIn(policy.baseDelaySeconds, "policy.baseDelaySeconds", 1, 86_400);
  const cap = intIn(policy.maxDelaySeconds, "policy.maxDelaySeconds", 1, 604_800);
  if (cap < base) throw new RangeError("invalid policy.maxDelaySeconds: below baseDelaySeconds");

  const byKey = new Map<string, { claim: AlertClaim; expiresAt: number }>();
  for (const raw of existingClaims) {
    if (!isRecord(raw)) throw new TypeError("invalid existingClaim: expected object");
    exactKeys(raw, CLAIM_KEYS, "existingClaim");
    const key = validId(raw.dispatchKey, "existingClaim.dispatchKey", 5000);
    validId(raw.workerId, "existingClaim.workerId", 200);
    if (byKey.has(key))
      throw new RangeError("invalid existingClaims: duplicate dispatchKey");
    const claimedAt = parseIso(raw.claimedAtIso, "existingClaim.claimedAtIso");
    const expiresAt = parseIso(raw.expiresAtIso, "existingClaim.expiresAtIso");
    if (expiresAt <= claimedAt)
      throw new RangeError("invalid existingClaim: expiresAtIso must exceed claimedAtIso");
    byKey.set(key, { claim: raw as unknown as AlertClaim, expiresAt });
  }

  // Valida todas as conclusões antes de qualquer skip: malformado nunca
  // é descartado em silêncio só porque o claim não é do declarante.
  const seen = new Set<string>();
  for (const raw of completions) {
    if (!isRecord(raw)) throw new TypeError("invalid completion: expected object");
    exactKeys(raw, COMPLETION_KEYS, "completion");
    if (!isRecord(raw.entry)) throw new TypeError("invalid entry: expected object");
    exactKeys(raw.entry, ENTRY_KEYS, "entry");
    const key = validId(raw.entry.dispatchKey, "entry.dispatchKey", 5000);
    if (seen.has(key)) throw new RangeError("invalid completions: duplicate dispatchKey");
    seen.add(key);
    if (raw.entry.channel !== "email" && raw.entry.channel !== "push" &&
        raw.entry.channel !== "in_app")
      throw new TypeError("invalid entry.channel: expected email|push|in_app");
    if (raw.entry.status !== "queued" && raw.entry.status !== "retry_scheduled")
      throw new TypeError("invalid entry.status: expected queued|retry_scheduled");
    if (raw.outcome !== "sent" && raw.outcome !== "transient_failure" &&
        raw.outcome !== "permanent_failure")
      throw new TypeError("invalid outcome: expected sent|transient_failure|permanent_failure");
    intIn(raw.attempt, "attempt", 1, maxAttempts);
  }

  const completed: AlertDispatchTransition[] = [];
  const releasedKeys: string[] = [];
  const skipped: AlertDispatchCompletionPlan["skipped"] = [];
  for (const completion of completions) {
    const key = completion.entry.dispatchKey;
    const existing = byKey.get(key);
    if (!existing) { skipped.push({ dispatchKey: key, reason: "not_held" }); continue; }
    if (existing.claim.workerId !== workerId) {
      skipped.push({ dispatchKey: key, reason: "not_owner" }); continue;
    }
    if (existing.expiresAt <= now) { // fronteira inclusive, igual à 145/146
      skipped.push({ dispatchKey: key, reason: "expired" }); continue;
    }
    completed.push(transicaoDespachoAlertas({
      entry: completion.entry, outcome: completion.outcome,
      attempt: completion.attempt, nowIso, policy,
    }));
    releasedKeys.push(key);
  }
  return {
    completed, releasedKeys, skipped,
    counts: { requested: completions.length, completed: completed.length,
      released: releasedKeys.length, skipped: skipped.length },
  };
}
