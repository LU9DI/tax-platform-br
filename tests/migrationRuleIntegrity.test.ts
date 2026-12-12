import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

// Simula, sem banco, o estado final de tax_rules após todas as migrations:
// aplica INSERTs na ordem dos arquivos respeitando ON CONFLICT DO NOTHING /
// DO UPDATE por id e por (tax_year, code, version). Foi a ausência deste
// teste que deixou a colisão de UUID ...274/275/276 passar (regras 2027
// sobrescritas/perdidas num banco migrado do zero).
type Rule = { id: string; year: number; code: string; version: string; active: boolean; params: string };

function finalRules(): Map<string, Rule> {
  const dir = join(process.cwd(), "migrations");
  const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
  const byId = new Map<string, Rule>();
  const insertRe =
    /\(\s*'(00000000-[0-9a-f-]{27,})'\s*,\s*(\d{4})\s*,\s*'([A-Z_0-9]+)'\s*,\s*'[^']*'\s*,\s*'([^']+)'\s*,\s*'[^']*'\s*,\s*'[^']*'\s*,\s*('(?:[^']|'')*')(?:::jsonb)?\s*,\s*'[^']*'\s*,\s*'[^']*'\s*,\s*(true|false)\s*\)\s*\n?ON CONFLICT \(([^)]+)\) DO (NOTHING|UPDATE)/g;
  for (const file of files) {
    const sql = readFileSync(join(dir, file), "utf8");
    // UPDATE ... SET active=false WHERE id IN (...) / id = '...'
    for (const m of sql.matchAll(/UPDATE tax_rules\s+SET active = false\s+WHERE id (?:IN \(([^)]+)\)|= '([^']+)')/g)) {
      const ids = m[1] ? [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]) : [m[2]];
      for (const id of ids) { const r = byId.get(id); if (r) r.active = false; }
    }
    for (const m of sql.matchAll(insertRe)) {
      const [, id, year, code, version, params, active, conflict, action] = m;
      const rule: Rule = { id, year: Number(year), code, version, active: active === "true", params };
      const sameKey = [...byId.values()].find(
        (r) => r.year === rule.year && r.code === code && r.version === version,
      );
      if (conflict.includes("id")) {
        if (byId.has(id)) { if (action === "UPDATE") byId.set(id, rule); }
        else if (sameKey) { if (action === "UPDATE") byId.set(sameKey.id, { ...rule, id: sameKey.id }); }
        else byId.set(id, rule);
      } else {
        if (sameKey) { if (action === "UPDATE") byId.set(sameKey.id, { ...rule, id: sameKey.id }); }
        else if (byId.has(id)) { if (action === "UPDATE") byId.set(id, rule); }
        else byId.set(id, rule);
      }
    }
  }
  return byId;
}

test("migrations: regras perdidas na colisão de UUID existem no estado final", () => {
  const rules = [...finalRules().values()];
  const has = (code: string, version: string) =>
    rules.some((r) => r.code === code && r.version === version && r.active);
  assert.ok(has("SIMPLES_NACIONAL_ANEXO_I_2027", "2027.1"), "Anexo I 2027");
  assert.ok(has("SIMPLES_NACIONAL_ANEXO_II_2027", "2027.1"), "Anexo II 2027");
  assert.ok(has("SIMPLES_NACIONAL_FATOR_R_2026", "2026.2"), "Fator R 2026.2");
  assert.ok(has("SIMPLES_NACIONAL_FATOR_R_2027", "2027.2"), "Fator R 2027.2");
  assert.ok(has("SIMPLES_NACIONAL_IBS_CBS_OPTIONS_2027", "2027.2"), "Opções IBS/CBS 2027.2");
  assert.ok(has("SIMPLES_NACIONAL_REVENUE_COMPOSITION_2027", "2027.1"), "Composição receita 2027");
  assert.ok(has("SIMPLES_NACIONAL_FATOR_R_ACTIVITY_CLASSIFICATION_2027", "2027.1"), "Classificação Fator R 2027");
});

test("migrations: Anexo IV 2026/2027 e teto MEI 2027 presentes", () => {
  const rules = [...finalRules().values()];
  const iv26 = rules.find((r) => r.code === "SIMPLES_NACIONAL_ANEXO_IV_2026" && r.active);
  const iv27 = rules.find((r) => r.code === "SIMPLES_NACIONAL_ANEXO_IV_2027" && r.active);
  assert.ok(iv26 && iv26.params.includes("0.33"), "Anexo IV 2026 6ª faixa 33%");
  assert.ok(iv27 && iv27.params.includes("0.329"), "Anexo IV 2027 6ª faixa 32,9%");
  const mei27 = rules.find((r) => r.code === "MEI_2027");
  assert.ok(mei27, "MEI_2027 existe");
  assert.equal(mei27.active, false, "MEI_2027 inativa até DAS ter fonte oficial");
  assert.ok(mei27.params.includes("110000"), "teto MEI 2027 R$ 110 mil");
});

test("migrations: nenhum ID novo (113+) reutiliza ID de outra regra", () => {
  const dir = join(process.cwd(), "migrations");
  const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
  const seen = new Map<string, string>();
  for (const file of files) {
    if (file < "20261211") {
      for (const m of readFileSync(join(dir, file), "utf8").matchAll(/'(00000000-[0-9a-f-]{27,})'\s*,\s*\d{4}\s*,\s*'([A-Z_0-9]+)'/g))
        if (!seen.has(m[1])) seen.set(m[1], m[2]);
      continue;
    }
    for (const m of readFileSync(join(dir, file), "utf8").matchAll(/'(00000000-[0-9a-f-]{27,})'\s*,\s*\d{4}\s*,\s*'([A-Z_0-9]+)'/g)) {
      assert.ok(!seen.has(m[1]), `${file}: ID ${m[1]} já usado por ${seen.get(m[1])}`);
      seen.set(m[1], m[2]);
    }
  }
});
