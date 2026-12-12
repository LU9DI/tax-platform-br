import { test } from "node:test";
import assert from "node:assert/strict";
import { alertasObrigacoes } from "../src/domain/alertasObrigacoes.js";
const o = (over: object = {}) => ({ id: "das-2026-12", title: "DAS", dueDate: "2026-12-21", status: "pendente" as const, ...over });
const base = { referenceDate: "2026-12-11", alertWindowDays: 7 };

test("G1 golden: vencida/hoje/proxima/futura/concluida e contagens", () => {
  const r = alertasObrigacoes({ ...base, obligations: [
    o(), o({ id: "a", title: "Atrasada", dueDate: "2026-12-01" }),
    o({ id: "h", title: "Hoje", dueDate: "2026-12-11" }),
    o({ id: "f", title: "Futura", dueDate: "2027-01-20" }),
    o({ id: "c", title: "Feita", dueDate: "2026-12-01", status: "concluida" }),
    o({ id: "p", title: "Proxima", dueDate: "2026-12-18" }),
  ]});
  assert.deepEqual(r.counts, { vencida: 1, hoje: 1, proxima: 1, futura: 2, concluida: 1 });
  assert.deepEqual(r.alerts.map(a => [a.id, a.level, a.daysUntilDue]),
    [["a", "vencida", -10], ["h", "hoje", 0], ["p", "proxima", 7]]);
  assert.equal(r.nextDueDate, "2026-12-11");
});
test("G2 ordem deterministica independente da entrada; entrada nao mutada", () => {
  const list = [o({ id: "b", title: "B", dueDate: "2026-12-05" }), o({ id: "a", title: "A", dueDate: "2026-12-05" })];
  const snapshot = JSON.stringify(list);
  const r1 = alertasObrigacoes({ ...base, obligations: list });
  const r2 = alertasObrigacoes({ ...base, obligations: [...list].reverse() });
  assert.deepEqual(r1.alerts.map(a => a.id), ["a", "b"]);
  assert.deepEqual(r1, r2); assert.equal(JSON.stringify(list), snapshot);
});
test("G3 janela zero so hoje/vencida; vazio sem alertas nem proximo vencimento", () => {
  const r = alertasObrigacoes({ referenceDate: "2026-12-11", alertWindowDays: 0,
    obligations: [o({ dueDate: "2026-12-12" })] });
  assert.equal(r.alerts.length, 0); assert.equal(r.counts.futura, 1);
  assert.equal(r.nextDueDate, "2026-12-12");
  const empty = alertasObrigacoes({ ...base, obligations: [] });
  assert.deepEqual(empty.counts, { vencida: 0, hoje: 0, proxima: 0, futura: 0, concluida: 0 });
  assert.equal(empty.nextDueDate, null);
});
test("G4 concluida vencida nao alerta nem conta como proximo vencimento", () => {
  const r = alertasObrigacoes({ ...base, obligations: [
    o({ status: "concluida", dueDate: "2026-12-12" })] });
  assert.equal(r.alerts.length, 0); assert.equal(r.nextDueDate, null);
});
test("G5 malformados lancam, sem default nem correcao silenciosa", () => {
  assert.throws(() => alertasObrigacoes({ ...base, obligations: [o(), o()] }), RangeError); // id duplicado
  assert.throws(() => alertasObrigacoes({ ...base, obligations: [o({ dueDate: "2026-02-30" })] }), RangeError);
  assert.throws(() => alertasObrigacoes({ ...base, obligations: [o({ status: "paga" })] } as never), TypeError);
  assert.throws(() => alertasObrigacoes({ ...base, alertWindowDays: 366, obligations: [] }), RangeError);
  assert.throws(() => alertasObrigacoes({ ...base, alertWindowDays: 1.5, obligations: [] }), TypeError);
  assert.throws(() => alertasObrigacoes({ obligations: [] } as never), TypeError);
  assert.throws(() => alertasObrigacoes({ ...base, obligations: [], extra: 1 } as never), TypeError);
  assert.throws(() => alertasObrigacoes({ ...base, referenceDate: "11/12/2026", obligations: [] }), RangeError);
});
