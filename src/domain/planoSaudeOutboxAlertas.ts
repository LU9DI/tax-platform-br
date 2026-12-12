// Spec 149 — plano de saúde da outbox de alertas (módulo puro).
// Observabilidade determinística sobre 142–148: classifica cada entrada
// (pronta, bloqueada por lease ativo, aguardando retentativa, final),
// resume claims (ativos/expirados/órfãos/sobre final, como na 148) e
// indica o próximo despertar do despachante. Não envia, não persiste,
// não lê relógio; persistir/despachar com auth é fatia própria.
import type { AlertClaim } from "./planoClaimAlertas.js";
import type { AlertOutboxEntry } from "./selecaoVencidosAlertas.js";

export interface AlertOutboxHealthInput {
  entries: AlertOutboxEntry[]; // até 1000, chave única (forma da 144)
  existingClaims: AlertClaim[]; // até 1000, chave única (forma da 145)
  nowIso: string; // instante declarado, ISO UTC estrito (...Z)
}
export interface AlertOutboxHealthPlan {
  readyKeys: string[]; // vencida sem lease ativo, ordem das entradas
  blockedKeys: string[]; // vencida com lease ativo, ordem das entradas
  waitingKeys: string[]; // retry_scheduled futura, ordem das entradas
  terminalKeys: string[]; // sent/dead, ordem das entradas
  orphanClaimKeys: string[]; // claim sem entrada, ordem dos claims
  // null quando nada aguarda; == nowIso quando já há pronta.
  nextWakeAtIso: string | null;
  counts: { entries: number; queued: number; retryScheduled: number;
    sent: number; dead: number; ready: number; blocked: number;
    waiting: number; terminal: number; claims: number;
    activeClaims: number; expiredClaims: number; orphanClaims: number;
    terminalClaims: number };
}
const INPUT_KEYS = ["entries", "existingClaims", "nowIso"];
const ENTRY_KEYS = ["dispatchKey", "channel", "status", "attempt", "nextAttemptAtIso"];
const CLAIM_KEYS = ["dispatchKey", "workerId", "claimedAtIso", "expiresAtIso"];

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

export function planoSaudeOutboxAlertas(
  input: AlertOutboxHealthInput,
): AlertOutboxHealthPlan {
  if (!isRecord(input)) throw new TypeError("invalid input: expected object");
  exactKeys(input, INPUT_KEYS, "input");
  const { entries, existingClaims, nowIso } = input;
  if (!Array.isArray(entries) || entries.length > 1000)
    throw new RangeError("invalid entries: expected array of at most 1000");
  if (!Array.isArray(existingClaims) || existingClaims.length > 1000)
    throw new RangeError("invalid existingClaims: expected array of at most 1000");
  const now = parseIso(nowIso, "nowIso");

  // Valida tudo antes de classificar: malformado nunca some do resumo.
  const parsed: { key: string; status: string; nextAt: number | null }[] = [];
  const statusByKey = new Map<string, string>();
  let queued = 0, retryScheduled = 0, sent = 0, dead = 0;
  for (const raw of entries) {
    if (!isRecord(raw)) throw new TypeError("invalid entry: expected object");
    exactKeys(raw, ENTRY_KEYS, "entry");
    const key = validId(raw.dispatchKey, "entry.dispatchKey", 5000);
    if (statusByKey.has(key))
      throw new RangeError("invalid entries: duplicate dispatchKey");
    if (raw.channel !== "email" && raw.channel !== "push" && raw.channel !== "in_app")
      throw new TypeError("invalid entry.channel: expected email|push|in_app");
    if (raw.status !== "queued" && raw.status !== "retry_scheduled" &&
        raw.status !== "sent" && raw.status !== "dead")
      throw new TypeError("invalid entry.status");
    if (typeof raw.attempt !== "number" || !Number.isInteger(raw.attempt))
      throw new TypeError("invalid entry.attempt: expected integer");
    let nextAt: number | null = null;
    if (raw.status === "queued") {
      if (raw.attempt !== 0 || raw.nextAttemptAtIso !== null)
        throw new RangeError("invalid queued entry: attempt 0, nextAttemptAtIso null");
      queued++;
    } else if (raw.status === "retry_scheduled") {
      if (raw.attempt < 1 || raw.attempt > 9)
        throw new RangeError("invalid retry_scheduled entry.attempt: expected 1..9");
      nextAt = parseIso(raw.nextAttemptAtIso, "entry.nextAttemptAtIso");
      retryScheduled++;
    } else {
      if (raw.attempt < 1 || raw.attempt > 10 || raw.nextAttemptAtIso !== null)
        throw new RangeError("invalid final entry: attempt 1..10, nextAttemptAtIso null");
      if (raw.status === "sent") sent++; else dead++;
    }
    statusByKey.set(key, raw.status);
    parsed.push({ key, status: raw.status, nextAt });
  }

  const claimExpiry = new Map<string, number>();
  const orphanClaimKeys: string[] = [];
  let activeClaims = 0, expiredClaims = 0, terminalClaims = 0;
  for (const raw of existingClaims) {
    if (!isRecord(raw)) throw new TypeError("invalid existingClaim: expected object");
    exactKeys(raw, CLAIM_KEYS, "existingClaim");
    const key = validId(raw.dispatchKey, "existingClaim.dispatchKey", 5000);
    validId(raw.workerId, "existingClaim.workerId", 200);
    if (claimExpiry.has(key))
      throw new RangeError("invalid existingClaims: duplicate dispatchKey");
    const claimedAt = parseIso(raw.claimedAtIso, "existingClaim.claimedAtIso");
    const expiresAt = parseIso(raw.expiresAtIso, "existingClaim.expiresAtIso");
    if (expiresAt <= claimedAt)
      throw new RangeError("invalid existingClaim: expiresAtIso must exceed claimedAtIso");
    claimExpiry.set(key, expiresAt);
    const status = statusByKey.get(key);
    // Mesma precedência da 148: órfão > final > expirado; resto é ativo.
    if (status === undefined) orphanClaimKeys.push(key);
    else if (status === "sent" || status === "dead") terminalClaims++;
    else if (expiresAt <= now) expiredClaims++; // fronteira inclusive
    else activeClaims++;
  }

  const readyKeys: string[] = [], blockedKeys: string[] = [];
  const waitingKeys: string[] = [], terminalKeys: string[] = [];
  let nextWake: number | null = null;
  const wakeAt = (ms: number) => {
    if (nextWake === null || ms < nextWake) nextWake = ms;
  };
  for (const { key, status, nextAt } of parsed) {
    if (status === "sent" || status === "dead") { terminalKeys.push(key); continue; }
    if (status === "retry_scheduled" && nextAt !== null && nextAt > now) {
      waitingKeys.push(key); wakeAt(nextAt); continue;
    }
    // Vencida (queued ou retry com nextAt <= now, fronteira inclusive).
    const expiresAt = claimExpiry.get(key);
    if (expiresAt !== undefined && expiresAt > now) {
      blockedKeys.push(key); wakeAt(expiresAt); // libera ao expirar o lease
    } else readyKeys.push(key);
  }

  return { readyKeys, blockedKeys, waitingKeys, terminalKeys, orphanClaimKeys,
    nextWakeAtIso: readyKeys.length > 0 ? new Date(now).toISOString()
      : nextWake === null ? null : new Date(nextWake).toISOString(),
    counts: { entries: entries.length, queued, retryScheduled, sent, dead,
      ready: readyKeys.length, blocked: blockedKeys.length,
      waiting: waitingKeys.length, terminal: terminalKeys.length,
      claims: existingClaims.length, activeClaims, expiredClaims,
      orphanClaims: orphanClaimKeys.length, terminalClaims } };
}
