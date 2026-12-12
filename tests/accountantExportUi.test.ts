import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Spec 140 — UI de exportação para contador (sobre o endpoint 138).
const server = readFileSync(new URL("../src/ui.ts", import.meta.url), "utf8");

test("G1 script inline do painel é sintaticamente válido", async () => {
  const { renderPrivateApp } = await import("../src/ui.js");
  const html = renderPrivateApp({} as never, "/dashboard");
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  assert.ok(scripts.length >= 2);
  for (const script of scripts) assert.doesNotThrow(() => new Function(script));
});

test("G2 lançamentos declarados, centavos string estrita, competência do mês da data", () => {
  assert.match(server, /id="exportacao-contador"/);
  assert.match(server, /Nada é inferido de receitas ou pagamentos/);
  assert.match(server, /competence:\s*parts\[0\]\.slice\(0,7\)/);
  assert.match(server, /amountCents:\s*parts\[4\]/);
  assert.doesNotMatch(server, /amountCents:Number/);
  assert.match(server, /Informe ao menos um lançamento declarado/);
});

test("G3 formato explícito, download com headers e erro isolado no card", () => {
  assert.match(server, /\/api\/companies\/" \+ encodeURIComponent\(company\.id\) \+ "\/accountant-export"/);
  assert.match(server, /Vírgula não pode ser separador de colunas e decimal/);
  assert.match(server, /downloadCsv\("exportacao-contador\.csv"/);
  assert.match(server, /X-Export-Neutralized-Fields/);
  assert.match(server, /id="exportMsg"/);
});
