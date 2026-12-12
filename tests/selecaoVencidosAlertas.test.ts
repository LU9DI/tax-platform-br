import { test } from "node:test";
import assert from "node:assert/strict";
import { selecaoVencidosAlertas } from "../src/domain/selecaoVencidosAlertas.js";

const nowIso = "2026-12-11T21:47:48Z";
const q = (k: string) => ({ dispatchKey: k, channel: "email" as const,
  status: "queued" as const, attempt: 0, nextAttemptAtIso: null });
const r = (k: string, at: string, attempt = 1) => ({ dispatchKey: k,
  channel: "push" as const, status: "retry_scheduled" as const, attempt,
  nextAttemptAtIso: at });

test("G1 golden: retry vencida antes de queued, ordem e contagens", () => {
  const out = selecaoVencidosAlertas({ nowIso, limit: 10, entries: [
    q("b-queued"), r("a-retry", "2026-12-11T21:47:48Z"),
    r("c-future", "2026-12-11T22:00:00Z"),
    { dispatchKey: "d-sent", channel: "in_app", status: "sent", attempt: 1, nextAttemptAtIso: null },
    { dispatchKey: "e-dead", channel: "email", status: "dead", attempt: 4, nextAttemptAtIso: null },
  ] });
  assert.deepEqual(out.selected.map((e) => e.dispatchKey), ["a-retry", "b-queued"]);
  assert.deepEqual(out.counts,
    { total: 5, due: 2, selected: 2, deferredDue: 0, future: 1, final: 2 });
});

test("G2 limite corta o lote e conta deferredDue; retry mais antiga primeiro", () => {
  const out = selecaoVencidosAlertas({ nowIso, limit: 2, entries: [
    q("q1"), r("r-new", "2026-12-11T21:40:00Z", 2),
    r("r-old", "2026-12-11T20:00:00Z", 3), q("q0"),
  ] });
  assert.deepEqual(out.selected.map((e) => e.dispatchKey), ["r-old", "r-new"]);
  assert.deepEqual([out.counts.due, out.counts.deferredDue], [4, 2]);
});

test("G3 deterministico independente da ordem; desempate por dispatchKey", () => {
  const entries = [q("z"), q("a"), r("m", "2026-12-11T21:00:00Z"),
    r("b", "2026-12-11T21:00:00Z")];
  const fwd = selecaoVencidosAlertas({ entries, nowIso, limit: 10 });
  const rev = selecaoVencidosAlertas({ entries: [...entries].reverse(), nowIso, limit: 10 });
  assert.deepEqual(fwd, rev);
  assert.deepEqual(fwd.selected.map((e) => e.dispatchKey), ["b", "m", "a", "z"]);
});

test("G4 vazio e entrada nao mutada; saida sao copias", () => {
  assert.deepEqual(selecaoVencidosAlertas({ entries: [], nowIso, limit: 1 }).counts,
    { total: 0, due: 0, selected: 0, deferredDue: 0, future: 0, final: 0 });
  const entries = [q("k1")];
  const snap = JSON.stringify(entries);
  const out = selecaoVencidosAlertas({ entries, nowIso, limit: 1 });
  out.selected[0].attempt = 9;
  assert.equal(JSON.stringify(entries), snap);
});

test("G5 malformados lancam: duplicata, inconsistencia, limite, instante, extra", () => {
  const ok = { entries: [q("k1")], nowIso, limit: 1 };
  assert.throws(() => selecaoVencidosAlertas(
    { ...ok, entries: [q("k1"), q("k1")] }), RangeError);
  assert.throws(() => selecaoVencidosAlertas(
    { ...ok, entries: [{ ...q("k1"), attempt: 1 }] }), RangeError);
  assert.throws(() => selecaoVencidosAlertas(
    { ...ok, entries: [r("k1", "2026-12-11T21:00:00Z", 10)] }), RangeError);
  assert.throws(() => selecaoVencidosAlertas(
    { ...ok, entries: [{ ...r("k1", "2026-12-11T21:00:00Z"), nextAttemptAtIso: null }] } as never),
    RangeError);
  assert.throws(() => selecaoVencidosAlertas({ ...ok, limit: 0 }), RangeError);
  assert.throws(() => selecaoVencidosAlertas({ ...ok, limit: 101 }), RangeError);
  assert.throws(() => selecaoVencidosAlertas({ ...ok, limit: 1.5 }), TypeError);
  assert.throws(() => selecaoVencidosAlertas(
    { ...ok, nowIso: "2026-02-30T00:00:00Z" }), RangeError);
  assert.throws(() => selecaoVencidosAlertas({ ...ok, extra: 1 } as never), TypeError);
  assert.throws(() => selecaoVencidosAlertas(
    { ...ok, entries: [{ ...q("k1"), status: "sending" }] } as never), TypeError);
});
