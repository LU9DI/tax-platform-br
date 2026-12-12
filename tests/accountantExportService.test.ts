import { test } from "node:test";
import assert from "node:assert/strict";
import { buildAccountantExport } from "../src/services/accountantExportService.js";

const entry = (over: object = {}) => ({
  competence: "2026-12", date: "2026-12-05", description: "Receita declarada",
  category: "receita", documentRef: "NF-1", amountCents: "123456", ...over,
});
const body = (over: object = {}) => ({
  entries: [entry()], delimiter: ";", decimalSeparator: ",",
  lineEnding: "\r\n", includeTotals: true, ...over,
});

test("G1 formata via spec 134 com amountCents string exato", () => {
  const r = buildAccountantExport(body({
    entries: [entry(), entry({ date: "2026-12-06", description: "Despesa", category: "despesa", documentRef: "", amountCents: "-23456" })],
  }));
  assert.equal(r.entryCount, 2);
  assert.equal(r.grandTotalCents, 100000n);
  assert.match(r.csv, /2026-12;2026-12-05;lancamento;Receita declarada;receita;NF-1;1234,56\r\n/);
  assert.match(r.csv, /total_geral;;;;1000,00\r\n$/);
});
test("G2 corpo exato sem padrão: ausente/extra/formato ambíguo lança", () => {
  assert.throws(() => buildAccountantExport(body({ includeTotals: undefined })), TypeError);
  assert.throws(() => buildAccountantExport({ ...body(), extra: 1 }), TypeError);
  assert.throws(() => buildAccountantExport(body({ delimiter: ",", decimalSeparator: "," })), RangeError);
  assert.throws(() => buildAccountantExport(body({ entries: "x" })), TypeError);
  assert.throws(() => buildAccountantExport(null), TypeError);
});
test("G3 amountCents só string inteira de centavos, sem float/atalho", () => {
  for (const bad of [123456, "12.34", "1e3", "+100", " 100", "", "01", "-0x10"])
    assert.throws(() => buildAccountantExport(body({ entries: [entry({ amountCents: bad })] })), TypeError, String(bad));
  assert.equal(buildAccountantExport(body({ entries: [entry({ amountCents: "-0" })] })).grandTotalCents, 0n);
});
test("G4 vazio gera só cabeçalho+totais; anti-injeção da 134 preservada", () => {
  const empty = buildAccountantExport(body({ entries: [] }));
  assert.equal(empty.entryCount, 0);
  assert.match(empty.csv, /total_geral;;;;0,00/);
  const r = buildAccountantExport(body({ entries: [entry({ description: "=2+2" })] }));
  assert.equal(r.neutralizedFieldCount, 1);
  assert.match(r.csv, /'=2\+2/);
});
