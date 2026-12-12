// Spec 145 — plano de claim (lease) da outbox de alertas (módulo puro).
// Decide, sobre o lote já selecionado como vencido (spec 144) e os claims
// declarados, quais entradas este worker pode reivindicar sem duplo
// despacho: sem claim ou com lease expirado reivindica; lease ativo pula
// (inclusive do próprio worker — renovação é fatia própria). Não persiste,
// não envia, não lê relógio; persistir com auth/isolamento é fatia própria.
import type { AlertOutboxEntry } from "./selecaoVencidosAlertas.js";

export interface AlertClaim {
  dispatchKey: string;
  workerId: string;
  claimedAtIso: string; // ISO UTC estrito (...Z)
  expiresAtIso: string; // > claimedAtIso
}
export interface AlertClaimPlanInput {
  selected: AlertOutboxEntry[]; // lote vencido da spec 144, ordem preservada
  existingClaims: AlertClaim[]; // claims declarados (ex.: lidos da outbox)
  workerId: string; // worker declarante, sem padrão
  nowIso: string; // instante declarado, ISO UTC estrito (...Z)
  leaseSeconds: number; // duração do lease, 10..3600, sem padrão
}
export interface AlertClaimPlan {
  claims: AlertClaim[]; // novos claims deste worker, na ordem de selected
  skippedActiveKeys: string[]; // lease ativo, na ordem de selected
  counts: {
    selected: number;
    claimed: number;
    reclaimedExpired: number; // subconjunto de claimed com lease expirado
    skippedActive: number;
  };
}
const INPUT_KEYS = ["selected", "existingClaims", "workerId", "nowIso", "leaseSeconds"];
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

export function planoClaimAlertas(input: AlertClaimPlanInput): AlertClaimPlan {
  if (!isRecord(input)) throw new TypeError("invalid input: expected object");
  exactKeys(input, INPUT_KEYS, "input");
  const { selected, existingClaims, workerId, nowIso, leaseSeconds } = input;
  if (!Array.isArray(selected) || selected.length > 100)
    throw new RangeError("invalid selected: expected array of at most 100");
  if (!Array.isArray(existingClaims) || existingClaims.length > 1000)
    throw new RangeError("invalid existingClaims: expected array of at most 1000");
  validId(workerId, "workerId", 200);
  if (typeof leaseSeconds !== "number" || !Number.isInteger(leaseSeconds))
    throw new TypeError("invalid leaseSeconds: expected integer");
  if (leaseSeconds < 10 || leaseSeconds > 3600)
    throw new RangeError("invalid leaseSeconds: expected 10..3600");
  const now = parseIso(nowIso, "nowIso");

  // Lote da 144: só vencidas (queued/retry_scheduled), chave única.
  const selectedKeys: string[] = [];
  const seenSelected = new Set<string>();
  for (const raw of selected) {
    if (!isRecord(raw)) throw new TypeError("invalid selected entry: expected object");
    exactKeys(raw, ENTRY_KEYS, "selected entry");
    const key = validId(raw.dispatchKey, "selected.dispatchKey", 5000);
    if (seenSelected.has(key))
      throw new RangeError("invalid selected: duplicate dispatchKey");
    seenSelected.add(key);
    if (raw.status !== "queued" && raw.status !== "retry_scheduled")
      throw new RangeError("invalid selected entry.status: expected queued|retry_scheduled");
    selectedKeys.push(key);
  }

  // Claims declarados: chave única; claim de chave fora do lote é
  // inconsistência do chamador (falha fechado, sem ignorar em silêncio).
  const byKey = new Map<string, { expiresAt: number }>();
  for (const raw of existingClaims) {
    if (!isRecord(raw)) throw new TypeError("invalid existingClaim: expected object");
    exactKeys(raw, CLAIM_KEYS, "existingClaim");
    const key = validId(raw.dispatchKey, "existingClaim.dispatchKey", 5000);
    validId(raw.workerId, "existingClaim.workerId", 200);
    if (byKey.has(key))
      throw new RangeError("invalid existingClaims: duplicate dispatchKey");
    if (!seenSelected.has(key))
      throw new RangeError("invalid existingClaims: dispatchKey not in selected");
    const claimedAt = parseIso(raw.claimedAtIso, "existingClaim.claimedAtIso");
    const expiresAt = parseIso(raw.expiresAtIso, "existingClaim.expiresAtIso");
    if (expiresAt <= claimedAt)
      throw new RangeError("invalid existingClaim: expiresAtIso must exceed claimedAtIso");
    byKey.set(key, { expiresAt });
  }

  const claimedAtIso = new Date(now).toISOString();
  const expiresAtIso = new Date(now + leaseSeconds * 1000).toISOString();
  const claims: AlertClaim[] = [];
  const skippedActiveKeys: string[] = [];
  let reclaimedExpired = 0;
  for (const key of selectedKeys) {
    const existing = byKey.get(key);
    if (existing && existing.expiresAt > now) {
      skippedActiveKeys.push(key); // lease ativo: outro (ou este) worker detém
      continue;
    }
    if (existing) reclaimedExpired++; // expirado (expiresAt <= now): reclaim
    claims.push({ dispatchKey: key, workerId, claimedAtIso, expiresAtIso });
  }
  return {
    claims,
    skippedActiveKeys,
    counts: {
      selected: selectedKeys.length,
      claimed: claims.length,
      reclaimedExpired,
      skippedActive: skippedActiveKeys.length,
    },
  };
}
