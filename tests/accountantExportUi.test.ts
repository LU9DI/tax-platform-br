import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Spec 140 — UI de exportação para contador (sobre o endpoint 138).
const server = readFileSync(new URL("../server.ts", import.meta.url), "utf8");

test("G1 script inline do painel é sintaticamente válido", () => {
  const start = server.indexOf("renderPrivateApp");
  const open = server.indexOf("<script>", start);
  const close = server.indexOf("</script>", open);
  assert.ok(open > start && close > open);
  const script = server.slice(open + "<script>".length, close)
    .replace("${JSON.stringify(path)}", '"/dashboard"');
  assert.doesNotThrow(() => new Function(script));
});

test("G2 lançamentos declarados, centavos string estrita, competência do mês da data", () => {
  assert.match(server, /id="accountantExport"/);
  assert.match(server, /Nada é inferido de receitas ou pagamentos/);
  assert.match(server, /competence:parts\[0\]\.slice\(0,7\)/);
  assert.match(server, /amountCents:parts\[4\]/);
  assert.doesNotMatch(server, /amountCents:Number/);
  assert.match(server, /Informe ao menos um lançamento declarado/);
});

test("G3 formato explícito, download com headers e erro isolado no card", () => {
  assert.match(server, /\/api\/companies\/"\+encodeURIComponent\(items\[0\]\.id\)\+"\/accountant-export"/);
  assert.match(server, /Vírgula não pode ser separador de colunas e decimal/);
  assert.match(server, /a\.download="exportacao-contador\.csv"/);
  assert.match(server, /X-Export-Neutralized-Fields/);
  assert.match(server, /id="exportMsg"/);
});
