import test from "node:test";
import assert from "node:assert/strict";
import { calculateCarneLeaoMonthly, carneLeaoDueDate } from "../src/services/carneLeaoService.js";

// Mirror of migration 20261211_113_irpf_mensal_2026_rule.sql parameters
// (PR #51). Sources: Receita Federal, tabela progressiva mensal 2026
// (Lei 15.191/2025), redução Lei 15.270/2025 e página oficial do
// carnê-leão (DARF 0190, vencimento último dia útil do mês subsequente,
// DARF mínimo de R$ 10,00 acumulado para o mês seguinte).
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

test("golden: R$ 8.000 PF, livro-caixa 1.000, INSS 500, 1 dependente -> DARF R$ 826,63", () => {
  const r = calculateCarneLeaoMonthly(
    { year: 2026, month: 1, incomeFromIndividuals: 8000, livroCaixaExpenses: 1000, officialSocialSecurity: 500, dependents: 1 },
    IRPF_2026
  );
  assert.equal(r.deductions.legalDeductions, 1689.59);
  assert.equal(r.taxableBase, 6310.41);
  assert.equal(r.taxBeforeReduction, 826.63); // 6310,41*27,5% - 908,73
  assert.equal(r.reduction, 0); // rendimentos acima de R$ 7.350
  assert.equal(r.taxDue, 826.63);
  assert.equal(r.darf.revenueCode, "0190");
  assert.equal(r.darf.assessmentPeriodEnd, "2026-01-31");
  assert.equal(r.darf.dueDate, "2026-02-27"); // 28/02/2026 é sábado
  assert.equal(r.darf.amount, 826.63);
  assert.equal(r.carryToNextMonth, 0);
});

test("golden: R$ 6.000 do exterior sem deduções -> simplificado + redução, DARF R$ 394,54", () => {
  const r = calculateCarneLeaoMonthly({ year: 2026, month: 3, incomeFromAbroad: 6000 }, IRPF_2026);
  assert.equal(r.deductions.deductionModeApplied, "simplified");
  assert.equal(r.taxableBase, 5392.8);
  assert.equal(r.taxBeforeReduction, 574.29);
  assert.equal(r.reduction, 179.75);
  assert.equal(r.darf.amount, 394.54);
  assert.equal(r.darf.dueDate, "2026-04-30");
});

test("rendimentos até R$ 5.000 pagam zero e não geram DARF", () => {
  const r = calculateCarneLeaoMonthly({ year: 2026, month: 5, incomeFromIndividuals: 4500, rentIncome: 500 }, IRPF_2026);
  assert.equal(r.income.grossIncome, 5000);
  assert.equal(r.taxDue, 0);
  assert.equal(r.darf.generated, false);
  assert.equal(r.carryToNextMonth, 0);
});

test("imposto abaixo de R$ 10 não gera DARF e acumula para o mês seguinte", () => {
  const r = calculateCarneLeaoMonthly(
    { year: 2026, month: 6, incomeFromIndividuals: 9000, livroCaixaExpenses: 6500 },
    IRPF_2026
  );
  assert.equal(r.taxableBase, 2500);
  assert.equal(r.taxDue, 5.34); // 2500*7,5% - 182,16, sem redução (rend. > 7.350)
  assert.equal(r.darf.generated, false);
  assert.equal(r.darf.amount, 0);
  assert.equal(r.carryToNextMonth, 5.34);
});

test("valor acumulado do mês anterior soma ao DARF quando atinge R$ 10", () => {
  const r = calculateCarneLeaoMonthly(
    { year: 2026, month: 7, incomeFromIndividuals: 9000, livroCaixaExpenses: 6500, carriedFromPreviousMonth: 5.34 },
    IRPF_2026
  );
  assert.equal(r.totalTax, 10.68);
  assert.equal(r.darf.amount, 10.68);
  assert.equal(r.carryToNextMonth, 0);
});

test("vencimento: último dia útil do mês subsequente, virada de ano", () => {
  assert.equal(carneLeaoDueDate(2026, 12), "2027-01-29"); // 31/01/2027 é domingo
  assert.equal(carneLeaoDueDate(2026, 1), "2026-02-27");
  assert.equal(carneLeaoDueDate(2026, 3), "2026-04-30");
  // Feriado nacional no fim do mês de vencimento antecipa p/ dia útil anterior:
  // recebimento em out/2026 vence em nov/2026; 30/11/2026 é segunda útil.
  assert.equal(carneLeaoDueDate(2026, 10), "2026-11-30");
  // dez/2026: 31/12 quinta útil (25/12 feriado não afeta o último dia útil)
  assert.equal(carneLeaoDueDate(2026, 11), "2026-12-31");
});

test("deduções maiores que o rendimento zeram a base, sem imposto negativo", () => {
  const r = calculateCarneLeaoMonthly(
    { year: 2026, month: 8, incomeFromIndividuals: 3000, livroCaixaExpenses: 5000, alimonyPaid: 1000 },
    IRPF_2026
  );
  assert.equal(r.taxableBase, 0);
  assert.equal(r.taxDue, 0);
});

test("entradas inválidas são rejeitadas", () => {
  assert.throws(() => calculateCarneLeaoMonthly({ year: 2026, month: 13, incomeFromIndividuals: 1000 }, IRPF_2026));
  assert.throws(() => calculateCarneLeaoMonthly({ year: 2026, month: 1, incomeFromIndividuals: -1 }, IRPF_2026));
  assert.throws(() => calculateCarneLeaoMonthly({ year: 2026, month: 1, livroCaixaExpenses: Number.NaN }, IRPF_2026));
  assert.throws(() => calculateCarneLeaoMonthly({ year: 2026, month: 1, dependents: 51 }, IRPF_2026));
});
