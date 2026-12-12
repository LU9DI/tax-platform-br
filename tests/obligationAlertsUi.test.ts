import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Spec 139 — UI de alertas de obrigações (só leitura, sobre o endpoint 137).
const server = readFileSync(new URL("../src/ui.ts", import.meta.url), "utf8");

test("G1 script inline do painel é sintaticamente válido", async () => {
  const { renderPrivateApp } = await import("../src/ui.js");
  const html = renderPrivateApp({} as never, "/dashboard");
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  assert.ok(scripts.length >= 2);
  for (const script of scripts) assert.doesNotThrow(() => new Function(script));
});

test("G2 busca alertas com referência civil local e janela explícita de 30 dias", () => {
  assert.match(server, /\/api\/obligations\/" \+ encodeURIComponent\(company\.id\) \+ "\/alerts\?referenceDate=" \+ referenceDate \+ "&windowDays=30"/);
  assert.match(server, /now\.getFullYear\(\)/);
  assert.doesNotMatch(server, /alerts\?referenceDate="\+new Date\(\)\.toISOString/);
});

test("G3 renderiza níveis/datas escapados, com vazio e erro isolados", () => {
  assert.match(server, /id="obligationAlerts"/);
  assert.match(server, /esc\(o\.title/);
  assert.match(server, /esc\(fmtDate\(o\.dueDate\)\)/);
  assert.match(server, /Nenhum alerta nos próximos 30 dias/);
  assert.match(server, /Não foi possível carregar os alertas agora/);
  assert.match(server, /vencida:\s*"Vencida",\s*hoje:\s*"Vence hoje",\s*proxima:\s*"Próxima"/);
});
