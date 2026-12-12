import { test } from "node:test";
import assert from "node:assert/strict";
import { parseAlertsQuery, buildObligationAlerts } from "../src/services/obligationAlertsService.js";

const row = (over: object = {}) => ({ id: "o1", name: "DAS-MEI", due_date: "2026-12-21", status: "pending", ...over });

test("G1 mapeia pending/overdue/done e classifica via spec 135", () => {
  const r = buildObligationAlerts([
    row(), row({ id: "o2", name: "Atrasada", due_date: "2026-12-01", status: "overdue" }),
    row({ id: "o3", name: "Feita", due_date: "2026-12-01", status: "done" }),
  ], "2026-12-11", 30);
  assert.deepEqual(r.counts, { vencida: 1, hoje: 0, proxima: 1, futura: 0, concluida: 1 });
  assert.deepEqual(r.alerts.map(a => [a.id, a.level]), [["o2", "vencida"], ["o1", "proxima"]]);
  assert.equal(r.nextDueDate, "2026-12-21");
});
test("G2 query exata sem padrão: válida passa, malformada lança", () => {
  assert.deepEqual(parseAlertsQuery({ referenceDate: "2026-12-11", windowDays: "7" }),
    { referenceDate: "2026-12-11", alertWindowDays: 7 });
  assert.throws(() => parseAlertsQuery({ referenceDate: "2026-12-11" }), TypeError);
  assert.throws(() => parseAlertsQuery({ referenceDate: "2026-12-11", windowDays: "7", extra: "1" }), TypeError);
  assert.throws(() => parseAlertsQuery({ referenceDate: "2026-02-30", windowDays: "7" }), RangeError);
  assert.throws(() => parseAlertsQuery({ referenceDate: "2026-12-11", windowDays: "366" }), RangeError);
  assert.throws(() => parseAlertsQuery({ referenceDate: "2026-12-11", windowDays: "-1" }), TypeError);
  assert.throws(() => parseAlertsQuery({ referenceDate: "2026-12-11", windowDays: "1.5" }), TypeError);
});
test("G3 status gravado desconhecido e título vazio falham fechado", () => {
  assert.throws(() => buildObligationAlerts([row({ status: "paid" })], "2026-12-11", 7), TypeError);
  assert.throws(() => buildObligationAlerts([row({ name: "  " })], "2026-12-11", 7), RangeError);
  assert.throws(() => buildObligationAlerts([row({ due_date: "21/12/2026" })], "2026-12-11", 7), RangeError);
});
test("G4 vazio sem alertas; nome com espaços das bordas é aparado", () => {
  const empty = buildObligationAlerts([], "2026-12-11", 0);
  assert.equal(empty.alerts.length, 0); assert.equal(empty.nextDueDate, null);
  const r = buildObligationAlerts([row({ name: " DAS " })], "2026-12-11", 30);
  assert.equal(r.alerts[0].title, "DAS");
});
