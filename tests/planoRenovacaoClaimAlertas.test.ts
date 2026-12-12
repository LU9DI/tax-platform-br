import { test } from "node:test";
import assert from "node:assert/strict";
import { planoRenovacaoClaimAlertas } from "../src/domain/planoRenovacaoClaimAlertas.js";

const nowIso = "2026-12-11T21:53:48Z";
const claim = (k: string, w: string, c: string, e: string) =>
  ({ dispatchKey: k, workerId: w, claimedAtIso: c, expiresAtIso: e });
const base = { workerId: "worker-a", nowIso, leaseSeconds: 300 };

test("G1 golden: dono ativo renova (claimedAt preservado) e libera", () => {
  const out = planoRenovacaoClaimAlertas({ ...base,
    requests: [{ dispatchKey: "k1", action: "renew" }, { dispatchKey: "k2", action: "release" }],
    existingClaims: [
      claim("k1", "worker-a", "2026-12-11T21:50:00Z", "2026-12-11T21:55:00Z"),
      claim("k2", "worker-a", "2026-12-11T21:50:00Z", "2026-12-11T21:55:00Z")] });
  assert.deepEqual(out.renewed, [{ dispatchKey: "k1", workerId: "worker-a",
    claimedAtIso: "2026-12-11T21:50:00.000Z", expiresAtIso: "2026-12-11T21:58:48.000Z" }]);
  assert.deepEqual(out.releasedKeys, ["k2"]);
  assert.deepEqual(out.counts, { requested: 2, renewed: 1, released: 1, skipped: 0 });
});

test("G2 renovacao nunca encurta lease vigente mais longo", () => {
  const out = planoRenovacaoClaimAlertas({ ...base, leaseSeconds: 10,
    requests: [{ dispatchKey: "k1", action: "renew" }],
    existingClaims: [claim("k1", "worker-a", "2026-12-11T21:50:00Z", "2026-12-11T22:50:00Z")] });
  assert.equal(out.renewed[0].expiresAtIso, "2026-12-11T22:50:00.000Z");
});

test("G3 pula: sem claim, outro dono, expirado (fronteira inclusive)", () => {
  const out = planoRenovacaoClaimAlertas({ ...base,
    requests: [
      { dispatchKey: "none", action: "renew" },
      { dispatchKey: "other", action: "release" },
      { dispatchKey: "edge", action: "renew" }],
    existingClaims: [
      claim("other", "worker-b", "2026-12-11T21:50:00Z", "2026-12-11T21:55:00Z"),
      claim("edge", "worker-a", "2026-12-11T21:48:48Z", nowIso)] });
  assert.deepEqual(out.skipped, [
    { dispatchKey: "none", reason: "not_held" },
    { dispatchKey: "other", reason: "not_owner" },
    { dispatchKey: "edge", reason: "expired" }]);
  assert.deepEqual(out.counts, { requested: 3, renewed: 0, released: 0, skipped: 3 });
});

test("G4 vazio, ordem dos pedidos e entrada nao mutada", () => {
  assert.deepEqual(planoRenovacaoClaimAlertas({ ...base, requests: [], existingClaims: [] }).counts,
    { requested: 0, renewed: 0, released: 0, skipped: 0 });
  const requests = [{ dispatchKey: "z", action: "release" as const },
    { dispatchKey: "a", action: "renew" as const }];
  const existingClaims = [
    claim("a", "worker-a", "2026-12-11T21:50:00Z", "2026-12-11T21:55:00Z"),
    claim("z", "worker-a", "2026-12-11T21:50:00Z", "2026-12-11T21:55:00Z")];
  const snap = JSON.stringify({ requests, existingClaims });
  const out = planoRenovacaoClaimAlertas({ ...base, requests, existingClaims });
  assert.deepEqual(out.releasedKeys, ["z"]);
  assert.deepEqual(out.renewed.map((c) => c.dispatchKey), ["a"]);
  assert.equal(JSON.stringify({ requests, existingClaims }), snap);
});

test("G5 malformados lancam: duplicata, acao, lease, claim invalido, extra", () => {
  const ok = { ...base, requests: [{ dispatchKey: "k1", action: "renew" as const }],
    existingClaims: [claim("k1", "worker-a", "2026-12-11T21:50:00Z", "2026-12-11T21:55:00Z")] };
  assert.throws(() => planoRenovacaoClaimAlertas({ ...ok,
    requests: [...ok.requests, ...ok.requests] }), RangeError);
  assert.throws(() => planoRenovacaoClaimAlertas({ ...ok,
    requests: [{ dispatchKey: "k1", action: "steal" as never }] }), RangeError);
  assert.throws(() => planoRenovacaoClaimAlertas({ ...ok, leaseSeconds: 9 }), RangeError);
  assert.throws(() => planoRenovacaoClaimAlertas({ ...ok, leaseSeconds: 1.5 }), TypeError);
  assert.throws(() => planoRenovacaoClaimAlertas({ ...ok, existingClaims: [
    claim("k1", "worker-a", "2026-12-11T21:55:00Z", "2026-12-11T21:55:00Z")] }), RangeError);
  assert.throws(() => planoRenovacaoClaimAlertas({ ...ok,
    existingClaims: [...ok.existingClaims, ...ok.existingClaims] }), RangeError);
  assert.throws(() => planoRenovacaoClaimAlertas({ ...ok, nowIso: "2026-02-30T00:00:00Z" }), RangeError);
  assert.throws(() => planoRenovacaoClaimAlertas({ ...ok, extra: 1 } as never), TypeError);
});
