import { test } from "node:test";
import assert from "node:assert/strict";
import { PUBLIC_PAGES, renderPrivacy, renderPrivateApp, renderSite } from "../src/ui.js";

const req = { protocol: "http", get: () => "localhost:3100" } as never;

test("páginas públicas têm conteúdo distinto e /recursos existe", () => {
  const paths = PUBLIC_PAGES.map(([path]) => path);
  assert.ok(paths.includes("/recursos"), "link Recursos do menu precisa de rota");
  const bodies = new Set<string>();
  for (const [path, title, description] of PUBLIC_PAGES) {
    const html = renderSite(req, path, title, description);
    const main = html.slice(html.indexOf("<main>"), html.indexOf("</main>"));
    assert.ok(!bodies.has(main), `conteúdo repetido em ${path}`);
    bodies.add(main);
    assert.ok(!html.includes("Calma Fiscal | Calma Fiscal"), `título duplicado em ${path}`);
    assert.ok(html.includes("Calma"), `marca Calma ausente em ${path}`);
    assert.ok(!html.includes("Tax Platform BR"), `marca antiga em ${path}`);
  }
  const home = renderSite(req, "/", "Calma Fiscal", "desc");
  assert.ok(home.includes("Calma. Seus impostos em dia, sem susto."), "tagline ausente na home");
  assert.ok(!home.includes("<title>Calma Fiscal | Calma Fiscal</title>"));
});

test("script do cliente compila (regressão: quebra de linha literal matava login e painel)", () => {
  for (const path of ["/login", "/cadastro", "/dashboard"]) {
    const html = renderPrivateApp(req, path);
    const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
    assert.ok(scripts.length >= 2, `scripts em ${path}`);
    for (const code of scripts) assert.doesNotThrow(() => new Function(code), `script inválido em ${path}`);
  }
});

test("painel: CSS do dashboard presente, sem cards falsos nem símbolos como ícone", () => {
  const html = renderPrivateApp(req, "/dashboard");
  for (const cls of [".bars", ".drawer", ".kpi", ".quickActions", ".alertBanner"]) {
    assert.ok(html.includes(cls), `classe ${cls} sem estilo na página privada`);
  }
  for (const bad of ["Conta</span>", "Operacional", "Carregando companies", "INSIGHT", "⚙", "↻", "①", "#99f6e4"]) {
    assert.ok(!html.includes(bad), `resíduo da UI antiga: ${bad}`);
  }
  for (const needed of ["Calculadoras", "Registrar receita", "Exportar indicadores (CSV)", 'role="dialog"', 'role="alertdialog"', "vence em"]) {
    assert.ok(html.includes(needed), `faltando no painel: ${needed}`);
  }
});

test("auth: sem navegação logada, autocomplete e erro anunciado", () => {
  const login = renderPrivateApp(req, "/login");
  assert.ok(!login.includes('id="logout"'));
  assert.ok(login.includes('autocomplete="current-password"'));
  assert.ok(login.includes('role="alert"'));
  const cadastro = renderPrivateApp(req, "/cadastro");
  assert.ok(cadastro.includes('autocomplete="new-password"'));
  assert.ok(cadastro.includes('minlength="10"'));
});

test("privacidade tem viewport", () => {
  assert.ok(renderPrivacy().includes('name="viewport"'));
});
