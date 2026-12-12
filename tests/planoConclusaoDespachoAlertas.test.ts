import { test } from "node:test";
import assert from "node:assert/strict";
import { planoConclusaoDespachoAlertas } from "../src/domain/planoConclusaoDespachoAlertas.js";

const nowIso = "2026-12-11T21:56:48Z";
const claim = (k: string, w: string, c: string, e: string) =>
  ({ dispatchKey: k, workerId: w, claimedAtIso: c, expiresAtIso: e });
const active = (k: string) =>
  claim(k, "worker-a", "2026-12-11T21:54:00Z", "2026-12-11T21:59:00Z");
const policy = { maxAttempts: 3, baseDelaySeconds: 60, maxDelaySeconds: 3600 };
const base = { workerId: "worker-a", nowIso, policy };
const completion = (k: string, outcome: "sent" | "transient_failure" | "permanent_failure",
  attempt = 1, status: "queued" | "retry_scheduled" = "queued") =>
  ({ entry: { dispatchKey: k, channel: "email" as const, status }, outcome, attempt });

test("G1 golden: dono ativo conclui sent e libera claim junto", () => {
  const out = planoConclusaoDespachoAlertas({ ...base,
    completions: [completion("k1", "sent")], existingClaims: [active("k1")] });
  assert.deepEqual(out.completed, [{ dispatchKey: "k1", channel: "email",
    status: "sent", attempt: 1, delaySeconds: null, nextAttemptAtIso: null }]);
  assert.deepEqual(out.releasedKeys, ["k1"]);
  assert.deepEqual(out.counts, { requested: 1, completed: 1, released: 1, skipped: 0 });
});

test("G2 falha transitoria agenda retry (143) e libera; permanente/max morre", () => {
  const out = planoConclusaoDespachoAlertas({ ...base,
    completions: [completion("k1", "transient_failure", 2, "retry_scheduled"),
      completion("k2", "permanent_failure"), completion("k3", "transient_failure", 3)],
    existingClaims: [active("k1"), active("k2"), active("k3")] });
  assert.deepEqual(out.completed.map((c) => [c.dispatchKey, c.status, c.delaySeconds,
    c.nextAttemptAtIso]), [
    ["k1", "retry_scheduled", 120, "2026-12-11T21:58:48.000Z"],
    ["k2", "dead", null, null],
    ["k3", "dead", null, null]]);
  assert.deepEqual(out.releasedKeys, ["k1", "k2", "k3"]);
});

test("G3 zumbi nao conclui: sem claim, outro dono, expirado (fronteira inclusive)", () => {
  const out = planoConclusaoDespachoAlertas({ ...base,
    completions: [completion("none", "sent"), completion("other", "sent"),
      completion("edge", "sent")],
    existingClaims: [
      claim("other", "worker-b", "2026-12-11T21:54:00Z", "2026-12-11T21:59:00Z"),
      claim("edge", "worker-a", "2026-12-11T21:51:48Z", nowIso)] });
  assert.deepEqual(out.completed, []);
  assert.deepEqual(out.releasedKeys, []);
  assert.deepEqual(out.skipped, [
    { dispatchKey: "none", reason: "not_held" },
    { dispatchKey: "other", reason: "not_owner" },
    { dispatchKey: "edge", reason: "expired" }]);
  assert.deepEqual(out.counts, { requested: 3, completed: 0, released: 0, skipped: 3 });
});

test("G4 vazio, ordem dos pedidos e entrada nao mutada", () => {
  assert.deepEqual(planoConclusaoDespachoAlertas({ ...base,
    completions: [], existingClaims: [] }).counts,
    { requested: 0, completed: 0, released: 0, skipped: 0 });
  const completions = [completion("z", "sent"), completion("a", "sent")];
  const existingClaims = [active("a"), active("z")];
  const snap = JSON.stringify({ completions, existingClaims });
  const out = planoConclusaoDespachoAlertas({ ...base, completions, existingClaims });
  assert.deepEqual(out.completed.map((c) => c.dispatchKey), ["z", "a"]);
  assert.equal(JSON.stringify({ completions, existingClaims }), snap);
});

test("G5 malformados lancam mesmo em skip: duplicata, outcome, attempt, extra", () => {
  const ok = { ...base, completions: [completion("k1", "sent")],
    existingClaims: [active("k1")] };
  assert.throws(() => planoConclusaoDespachoAlertas({ ...ok,
    completions: [...ok.completions, ...ok.completions] }), RangeError);
  assert.throws(() => planoConclusaoDespachoAlertas({ ...ok, existingClaims: [],
    completions: [completion("k1", "exploded" as never)] }), TypeError);
  assert.throws(() => planoConclusaoDespachoAlertas({ ...ok,
    completions: [completion("k1", "sent", 4)] }), RangeError);
  assert.throws(() => planoConclusaoDespachoAlertas({ ...ok,
    completions: [completion("k1", "sent", 1, "sent" as never)] }), TypeError);
  assert.throws(() => planoConclusaoDespachoAlertas({ ...ok,
    policy: { ...policy, maxDelaySeconds: 30 } }), RangeError);
  assert.throws(() => planoConclusaoDespachoAlertas({ ...ok,
    existingClaims: [...ok.existingClaims, ...ok.existingClaims] }), RangeError);
  assert.throws(() => planoConclusaoDespachoAlertas({ ...ok,
    nowIso: "2026-02-30T00:00:00Z" }), RangeError);
  assert.throws(() => planoConclusaoDespachoAlertas({ ...ok, extra: 1 } as never), TypeError);
});
