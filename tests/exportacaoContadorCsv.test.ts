import { test } from "node:test";
import assert from "node:assert/strict";
import { exportacaoContadorCsv } from "../src/domain/exportacaoContadorCsv.js";
const base = { delimiter: ";" as const, decimalSeparator: "," as const, lineEnding: "\r\n" as const, includeTotals: true };
const e = (over: object = {}) => ({ competence: "2026-12", date: "2026-12-02", description: "Receita servico", category: "receita", documentRef: "NF-1", amountCents: 123456n, ...over });

test("G1 golden pt-BR ; e virgula decimal, totais exatos", () => {
  const r = exportacaoContadorCsv({ ...base, entries: [e(), e({ date: "2026-12-03", description: "Taxa", category: "despesa", documentRef: "", amountCents: -5000n })] });
  assert.equal(r.csv,
    "competencia;data;tipo;descricao;categoria;documento;valor\r\n" +
    "2026-12;2026-12-02;lancamento;Receita servico;receita;NF-1;1234,56\r\n" +
    "2026-12;2026-12-03;lancamento;Taxa;despesa;;-50,00\r\n" +
    "2026-12;;total_competencia;;;;1184,56\r\n" +
    ";;total_geral;;;;1184,56\r\n");
  assert.equal(r.grandTotalCents, 118456n); assert.equal(r.positiveCents, 123456n); assert.equal(r.negativeCents, -5000n);
  assert.deepEqual(r.totalsByCompetence, [{ competence: "2026-12", count: 2, totalCents: 118456n, positiveCents: 123456n, negativeCents: -5000n }]);
});
test("G2 ordem deterministica independente da entrada; vazio so cabecalho+total zero", () => {
  const a = exportacaoContadorCsv({ ...base, includeTotals: false, entries: [e({ date: "2026-12-03", description: "B" }), e({ description: "A" })] });
  const b = exportacaoContadorCsv({ ...base, includeTotals: false, entries: [e({ description: "A" }), e({ date: "2026-12-03", description: "B" })] });
  assert.equal(a.csv, b.csv); assert.ok(a.csv.indexOf(";A;") < a.csv.indexOf(";B;"));
  const empty = exportacaoContadorCsv({ ...base, entries: [] });
  assert.equal(empty.entryCount, 0); assert.equal(empty.grandTotalCents, 0n);
  assert.ok(empty.csv.endsWith(";;total_geral;;;;0,00\r\n"));
});
test("G3 quoting delimitador/aspas e anti-injecao de formula", () => {
  const r = exportacaoContadorCsv({ ...base, includeTotals: false, entries: [
    e({ description: '=HYPERLINK("x")', category: "a;b", documentRef: "@cmd" }),
    e({ date: "2026-12-04", description: "-2+3", category: "ok", documentRef: "" }),
  ]});
  assert.ok(r.csv.includes(`"'=HYPERLINK(""x"")";"a;b";'@cmd;`));
  assert.ok(r.csv.includes("lancamento;'-2+3;ok;;"));
  assert.equal(r.neutralizedFieldCount, 3);
});
test("G4 multi-competencia, formato maquina , e ponto", () => {
  const r = exportacaoContadorCsv({ delimiter: ",", decimalSeparator: ".", lineEnding: "\n", includeTotals: true, entries: [
    e({ competence: "2027-01", date: "2027-01-05", amountCents: 100n }), e({ amountCents: 200n })]});
  assert.equal(r.totalsByCompetence.map(t => t.competence).join(), "2026-12,2027-01");
  assert.ok(r.csv.includes("2027-01,,total_competencia,,,,1.00\n"));
  assert.ok(r.csv.endsWith(",,total_geral,,,,3.00\n"));
});
test("G5 malformados lancam, sem default nem correcao silenciosa", () => {
  assert.throws(() => exportacaoContadorCsv({ ...base, entries: [e({ competence: "2026-11" })] }), RangeError);
  assert.throws(() => exportacaoContadorCsv({ ...base, entries: [e({ date: "2026-12-32" })] }), RangeError);
  assert.throws(() => exportacaoContadorCsv({ ...base, entries: [e({ description: " x" })] }), RangeError);
  assert.throws(() => exportacaoContadorCsv({ ...base, entries: [e({ description: "a\nb" })] }), RangeError);
  assert.throws(() => exportacaoContadorCsv({ ...base, entries: [e({ amountCents: 1.5 })] } as never), TypeError);
  assert.throws(() => exportacaoContadorCsv({ delimiter: ",", decimalSeparator: ",", lineEnding: "\n", includeTotals: false, entries: [] }), RangeError);
  assert.throws(() => exportacaoContadorCsv({ ...base, entries: [], extra: 1 } as never), TypeError);
  assert.throws(() => exportacaoContadorCsv({ entries: [] } as never), TypeError);
});
