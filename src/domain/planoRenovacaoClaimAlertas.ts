// Spec 146 — plano de renovação/liberação de claim da outbox (módulo puro).
// Complementa a 145: só o dono de lease ainda ativo renova ou libera.
// Lease expirado (inclusive do próprio worker) não renova — deve ser
// reclamado via plano da 145, para não ressuscitar claim zumbi nem
// atropelar outro worker que já o reclamou. Renovação nunca encurta o
// lease vigente. Não persiste, não envia, não lê relógio.
import type { AlertClaim } from "./planoClaimAlertas.js";

export interface AlertClaimRenewalRequest {
  dispatchKey: string;
  action: "renew" | "release";
}
export interface AlertClaimRenewalInput {
  requests: AlertClaimRenewalRequest[]; // até 100, chave única, ordem preservada
  existingClaims: AlertClaim[]; // claims declarados, até 1000, chave única
  workerId: string; // worker declarante, sem padrão
  nowIso: string; // instante declarado, ISO UTC estrito (...Z)
  leaseSeconds: number; // extensão a partir de now, 10..3600, sem padrão
}
export interface AlertClaimRenewalPlan {
  renewed: AlertClaim[]; // claimedAt preservado, expires nunca encurta
  releasedKeys: string[];
  skipped: { dispatchKey: string; reason: "not_held" | "not_owner" | "expired" }[];
  counts: { requested: number; renewed: number; released: number; skipped: number };
}
const INPUT_KEYS = ["requests", "existingClaims", "workerId", "nowIso", "leaseSeconds"];
const REQUEST_KEYS = ["dispatchKey", "action"];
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

export function planoRenovacaoClaimAlertas(
  input: AlertClaimRenewalInput,
): AlertClaimRenewalPlan {
  if (!isRecord(input)) throw new TypeError("invalid input: expected object");
  exactKeys(input, INPUT_KEYS, "input");
  const { requests, existingClaims, workerId, nowIso, leaseSeconds } = input;
  if (!Array.isArray(requests) || requests.length > 100)
    throw new RangeError("invalid requests: expected array of at most 100");
  if (!Array.isArray(existingClaims) || existingClaims.length > 1000)
    throw new RangeError("invalid existingClaims: expected array of at most 1000");
  validId(workerId, "workerId", 200);
  if (typeof leaseSeconds !== "number" || !Number.isInteger(leaseSeconds))
    throw new TypeError("invalid leaseSeconds: expected integer");
  if (leaseSeconds < 10 || leaseSeconds > 3600)
    throw new RangeError("invalid leaseSeconds: expected 10..3600");
  const now = parseIso(nowIso, "nowIso");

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

  const renewed: AlertClaim[] = [];
  const releasedKeys: string[] = [];
  const skipped: AlertClaimRenewalPlan["skipped"] = [];
  const seen = new Set<string>();
  for (const raw of requests) {
    if (!isRecord(raw)) throw new TypeError("invalid request: expected object");
    exactKeys(raw, REQUEST_KEYS, "request");
    const key = validId(raw.dispatchKey, "request.dispatchKey", 5000);
    if (seen.has(key)) throw new RangeError("invalid requests: duplicate dispatchKey");
    seen.add(key);
    if (raw.action !== "renew" && raw.action !== "release")
      throw new RangeError("invalid request.action: expected renew|release");
    const existing = byKey.get(key);
    if (!existing) { skipped.push({ dispatchKey: key, reason: "not_held" }); continue; }
    if (existing.claim.workerId !== workerId) {
      skipped.push({ dispatchKey: key, reason: "not_owner" }); continue;
    }
    if (existing.expiresAt <= now) { // fronteira inclusive, igual à 145
      skipped.push({ dispatchKey: key, reason: "expired" }); continue;
    }
    if (raw.action === "release") { releasedKeys.push(key); continue; }
    const extended = Math.max(existing.expiresAt, now + leaseSeconds * 1000);
    renewed.push({
      dispatchKey: key,
      workerId,
      claimedAtIso: new Date(parseIso(existing.claim.claimedAtIso, "claimedAtIso")).toISOString(),
      expiresAtIso: new Date(extended).toISOString(),
    });
  }
  return {
    renewed, releasedKeys, skipped,
    counts: { requested: requests.length, renewed: renewed.length,
      released: releasedKeys.length, skipped: skipped.length },
  };
}
