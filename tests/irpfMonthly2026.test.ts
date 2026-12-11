import test from "node:test";
import assert from "node:assert/strict";
import { calculateIrpfMonthly } from "../src/services/taxService.js";

// Mirror of migration 20261211_113_irpf_mensal_2026_rule.sql parameters.
// Sources: Receita Federal, tabela progressiva mensal 2026
// (Lei 15.191/2025) e redução Lei 15.270/2025.
const IRPF_2026 = {
  brackets: [
    { max_base: 2428.8, rate: 0, deduction: 0 },
    { max_base: 2826.65, rate: 0.075, deduction: 182.16 },
    { max_base: 3751.05, rate: 0.15, deduction: 394.16 },
    { max_base: 4664.68, rate: 0.225, deduction: 675.49 },
    { max_base: null, rate: 0.275, deduction: 908.73 }
  ],
  dependent_deduction: 189.59,
  simplified_discount: 607.2,
  reduction: {
    zero_tax_up_to_income: 5000,
    max_reduction: 312.89,
    formula_intercept: 978.62,
    formula_coefficient: 0.133145,
    formula_up_to_income: 7350
  }
};

test("golden vector: R$ 6.000 com desconto simplificado -> R$ 394,54", () => {
  const r = calculateIrpfMonthly({ grossIncome: 6000, deductionMode: "simplified", year: 2026 }, IRPF_2026);
  assert.equal(r.taxableBase, 5392.8);
  assert.equal(r.taxBeforeReduction, 574.29);
  assert.equal(r.reduction, 179.75);
  assert.equal(r.taxDue, 394.54);
});

test("zero income pays zero", () => {
  const r = calculateIrpfMonthly({ grossIncome: 0 }, IRPF_2026);
  assert.equal(r.taxDue, 0);
  assert.equal(r.effectiveRate, 0);
});

test("income up to R$ 5.000 pays zero after reduction", () => {
  for (const grossIncome of [2428.8, 3000, 4999.99, 5000]) {
    const r = calculateIrpfMonthly({ grossIncome }, IRPF_2026);
    assert.equal(r.taxDue, 0, `grossIncome=${grossIncome}`);
  }
});

test("reduction formula boundary at R$ 7.350 and none above", () => {
  const at = calculateIrpfMonthly({ grossIncome: 7350 }, IRPF_2026);
  assert.equal(at.reduction, 0); // 978,62 - 0,133145*7350 = 0,00425 -> R$ 0,00
  const above = calculateIrpfMonthly({ grossIncome: 7350.01 }, IRPF_2026);
  assert.equal(above.reduction, 0);
  assert.equal(above.taxDue, above.taxBeforeReduction);
});

test("bracket boundaries on taxable base", () => {
  // legal mode with no deductions: base = gross income
  const exempt = calculateIrpfMonthly({ grossIncome: 2428.8, deductionMode: "legal" }, IRPF_2026);
  assert.equal(exempt.bracket.rate, 0);
  const first = calculateIrpfMonthly({ grossIncome: 2826.65, deductionMode: "legal" }, IRPF_2026);
  assert.equal(first.bracket.rate, 0.075);
  const top = calculateIrpfMonthly({ grossIncome: 4664.69, deductionMode: "legal" }, IRPF_2026);
  assert.equal(top.bracket.rate, 0.275);
});

test("best mode picks legal deductions when they beat simplified", () => {
  const r = calculateIrpfMonthly({ grossIncome: 10000, dependents: 2, otherDeductions: 900 }, IRPF_2026);
  assert.equal(r.legalDeductions, 1279.18);
  assert.equal(r.deductionModeApplied, "legal");
  assert.equal(r.taxableBase, 8720.82);
});

test("best mode picks simplified when legal deductions are smaller", () => {
  const r = calculateIrpfMonthly({ grossIncome: 10000, dependents: 1 }, IRPF_2026);
  assert.equal(r.deductionModeApplied, "simplified");
  assert.equal(r.deductionApplied, 607.2);
});

test("high income: no reduction, top bracket", () => {
  const r = calculateIrpfMonthly({ grossIncome: 20000, deductionMode: "simplified" }, IRPF_2026);
  assert.equal(r.taxableBase, 19392.8);
  assert.equal(r.taxBeforeReduction, 4424.29);
  assert.equal(r.reduction, 0);
  assert.equal(r.taxDue, 4424.29);
});

test("invalid inputs are rejected", () => {
  assert.throws(() => calculateIrpfMonthly({ grossIncome: -1 }, IRPF_2026));
  assert.throws(() => calculateIrpfMonthly({ grossIncome: 1000, dependents: 1.5 }, IRPF_2026));
  assert.throws(() => calculateIrpfMonthly({ grossIncome: 1000, deductionMode: "x" as any }, IRPF_2026));
  assert.throws(() => calculateIrpfMonthly({ grossIncome: 1000 }, { ...IRPF_2026, brackets: [] }));
});
