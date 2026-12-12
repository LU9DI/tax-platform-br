import { test } from "node:test";
import assert from "node:assert/strict";
import { planoClaimAlertas } from "../src/domain/planoClaimAlertas.js";

const nowIso = "2026-12-11T21:50:39Z";
const q = (k: string) => ({ dispatchKey: k, channel: "email" as const,
  status: "queued" as const, attempt: 0, nextAttemptAtIso: null });
const claim = (k: string, workerId: string, claimedAtIso: string, expiresAtIso: string) =>
  ({ dispatchKey: k, workerId, claimedAtIso, expiresAtIso });
const base = { workerId: "worker-a", nowIso, leaseSeconds: 300 };

test("G1 golden: sem claim reivindica, expirado reclama, ativo pula", () => {
  const out = planoClaimAlertas({ ...base,
    selected: [q("k-free"), q("k-expired"), q("k-active")],
    existingClaims: [
      claim("k-expired", "worker-b", "2026-12-11T21:40:00Z", "2026-12-11T21:45:00Z"),
      claim("k-active", "worker-b", "2026-12-11T21:49:00Z", "2026-12-11T21:54:00Z"),
    ] });
  assert.deepEqual(out.claims.map((c) => c.dispatchKey), ["k-free", "k-expired"]);
  assert.deepEqual(out.claims[0], { dispatchKey: "k-free", workerId: "worker-a",
    claimedAtIso: "2026-12-11T21:50:39.000Z", expiresAtIso: "2026-12-11T21:55:39.000Z" });
  assert.deepEqual(out.skippedActiveKeys, ["k-active"]);
  assert.deepEqual(out.counts,
    { selected: 3, claimed: 2, reclaimedExpired: 1, skippedActive: 1 });
});

test("G2 fronteira: expiresAt == now expirou; lease do proprio worker ativo pula", () => {
  const out = planoClaimAlertas({ ...base,
    selected: [q("k-edge"), q("k-own")],
    existingClaims: [
      claim("k-edge", "worker-b", "2026-12-11T21:45:39Z", nowIso),
      claim("k-own", "worker-a", "2026-12-11T21:49:00Z", "2026-12-11T21:54:00Z"),
    ] });
  assert.deepEqual(out.claims.map((c) => c.dispatchKey), ["k-edge"]);
  assert.deepEqual(out.skippedActiveKeys, ["k-own"]);
  assert.equal(out.counts.reclaimedExpired, 1);
});

test("G3 ordem de selected preservada; ordem dos claims existentes nao importa", () => {
  const selected = [q("z"), q("a"), q("m")];
  const claims = [
    claim("a", "worker-b", "2026-12-11T21:49:00Z", "2026-12-11T21:54:00Z"),
    claim("m", "worker-b", "2026-12-11T21:40:00Z", "2026-12-11T21:45:00Z"),
  ];
  const fwd = planoClaimAlertas({ ...base, selected, existingClaims: claims });
  const rev = planoClaimAlertas({ ...base, selected,
    existingClaims: [...claims].reverse() });
  assert.deepEqual(fwd, rev);
  assert.deepEqual(fwd.claims.map((c) => c.dispatchKey), ["z", "m"]);
  assert.deepEqual(fwd.skippedActiveKeys, ["a"]);
});

test("G4 vazio e entrada nao mutada", () => {
  assert.deepEqual(
    planoClaimAlertas({ ...base, selected: [], existingClaims: [] }).counts,
    { selected: 0, claimed: 0, reclaimedExpired: 0, skippedActive: 0 });
  const selected = [q("k1")];
  const existingClaims = [claim("k1", "worker-b",
    "2026-12-11T21:40:00Z", "2026-12-11T21:45:00Z")];
  const snap = JSON.stringify({ selected, existingClaims });
  planoClaimAlertas({ ...base, selected, existingClaims });
  assert.equal(JSON.stringify({ selected, existingClaims }), snap);
});

test("G5 malformados lancam: duplicata, fora do lote, final, lease, extra", () => {
  const ok = { ...base, selected: [q("k1")], existingClaims: [] };
  assert.throws(() => planoClaimAlertas(
    { ...ok, selected: [q("k1"), q("k1")] }), RangeError);
  assert.throws(() => planoClaimAlertas({ ...ok, existingClaims: [
    claim("k1", "w", "2026-12-11T21:40:00Z", "2026-12-11T21:45:00Z"),
    claim("k1", "w", "2026-12-11T21:40:00Z", "2026-12-11T21:45:00Z")] }), RangeError);
  assert.throws(() => planoClaimAlertas({ ...ok, existingClaims: [
    claim("other", "w", "2026-12-11T21:40:00Z", "2026-12-11T21:45:00Z")] }), RangeError);
  assert.throws(() => planoClaimAlertas({ ...ok, existingClaims: [
    claim("k1", "w", "2026-12-11T21:45:00Z", "2026-12-11T21:45:00Z")] }), RangeError);
  assert.throws(() => planoClaimAlertas({ ...ok,
    selected: [{ ...q("k1"), status: "sent", attempt: 1 }] as never }), RangeError);
  assert.throws(() => planoClaimAlertas({ ...ok, leaseSeconds: 9 }), RangeError);
  assert.throws(() => planoClaimAlertas({ ...ok, leaseSeconds: 3601 }), RangeError);
  assert.throws(() => planoClaimAlertas({ ...ok, leaseSeconds: 1.5 }), TypeError);
  assert.throws(() => planoClaimAlertas({ ...ok, workerId: "" }), RangeError);
  assert.throws(() => planoClaimAlertas(
    { ...ok, nowIso: "2026-02-30T00:00:00Z" }), RangeError);
  assert.throws(() => planoClaimAlertas({ ...ok, extra: 1 } as never), TypeError);
});
