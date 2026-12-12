import { test } from "node:test";
import assert from "node:assert/strict";
import { transicaoDespachoAlertas } from "../src/domain/transicaoDespachoAlertas.js";

const entry = { dispatchKey: "142|email|20:dono@exemplo.com.br|9:das-2026", channel: "email" as const, status: "queued" as const };
const policy = { maxAttempts: 4, baseDelaySeconds: 60, maxDelaySeconds: 900 };
const nowIso = "2026-12-11T21:43:48Z";

test("G1 golden: enviada encerra sem reagendamento, chave preservada", () => {
  assert.deepEqual(transicaoDespachoAlertas({ entry, outcome: "sent", attempt: 1, nowIso, policy }),
    { dispatchKey: entry.dispatchKey, channel: "email", status: "sent", attempt: 1,
      delaySeconds: null, nextAttemptAtIso: null });
});

test("G2 falha transitoria reagenda com backoff exponencial deterministico", () => {
  const r1 = transicaoDespachoAlertas({ entry, outcome: "transient_failure", attempt: 1, nowIso, policy });
  assert.deepEqual([r1.status, r1.delaySeconds, r1.nextAttemptAtIso],
    ["retry_scheduled", 60, "2026-12-11T21:44:48.000Z"]);
  const r2 = transicaoDespachoAlertas({
    entry: { ...entry, status: "retry_scheduled" }, outcome: "transient_failure",
    attempt: 2, nowIso, policy });
  assert.deepEqual([r2.delaySeconds, r2.nextAttemptAtIso], [120, "2026-12-11T21:45:48.000Z"]);
  const capped = transicaoDespachoAlertas({ entry, outcome: "transient_failure", attempt: 3,
    nowIso, policy: { maxAttempts: 10, baseDelaySeconds: 3600, maxDelaySeconds: 9000 } });
  assert.equal(capped.delaySeconds, 9000); // 3600*4=14400 -> teto
});

test("G3 falha permanente morre na hora; transitoria na ultima tentativa morre", () => {
  assert.equal(transicaoDespachoAlertas(
    { entry, outcome: "permanent_failure", attempt: 1, nowIso, policy }).status, "dead");
  const last = transicaoDespachoAlertas(
    { entry, outcome: "transient_failure", attempt: 4, nowIso, policy });
  assert.deepEqual([last.status, last.delaySeconds, last.nextAttemptAtIso], ["dead", null, null]);
  assert.equal(transicaoDespachoAlertas({ entry, outcome: "transient_failure", attempt: 1,
    nowIso, policy: { ...policy, maxAttempts: 1 } }).status, "dead");
});

test("G4 entrada nao mutada; milissegundos aceitos e preservados no calculo", () => {
  const snap = JSON.stringify(entry);
  const r = transicaoDespachoAlertas({ entry, outcome: "transient_failure", attempt: 1,
    nowIso: "2026-12-11T21:43:48.500Z", policy });
  assert.equal(r.nextAttemptAtIso, "2026-12-11T21:44:48.500Z");
  assert.equal(JSON.stringify(entry), snap);
});

test("G5 malformados lancam: estado final, tentativa, politica, instante, extra", () => {
  const ok = { entry, outcome: "sent" as const, attempt: 1, nowIso, policy };
  assert.throws(() => transicaoDespachoAlertas(
    { ...ok, entry: { ...entry, status: "sent" } } as never), TypeError);
  assert.throws(() => transicaoDespachoAlertas({ ...ok, attempt: 5 }), RangeError);
  assert.throws(() => transicaoDespachoAlertas({ ...ok, attempt: 0 }), RangeError);
  assert.throws(() => transicaoDespachoAlertas({ ...ok, attempt: 1.5 }), TypeError);
  assert.throws(() => transicaoDespachoAlertas(
    { ...ok, policy: { ...policy, maxDelaySeconds: 30 } }), RangeError);
  assert.throws(() => transicaoDespachoAlertas(
    { ...ok, policy: { ...policy, maxAttempts: 11 } }), RangeError);
  assert.throws(() => transicaoDespachoAlertas({ ...ok, nowIso: "2026-12-11 21:43:48" }), RangeError);
  assert.throws(() => transicaoDespachoAlertas({ ...ok, nowIso: "2026-02-30T00:00:00Z" }), RangeError);
  assert.throws(() => transicaoDespachoAlertas({ ...ok, outcome: "timeout" } as never), TypeError);
  assert.throws(() => transicaoDespachoAlertas({ ...ok, extra: 1 } as never), TypeError);
  assert.throws(() => transicaoDespachoAlertas({ entry } as never), TypeError);
});
