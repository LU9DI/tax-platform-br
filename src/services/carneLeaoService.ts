import { calculateIrpfMonthly, type IrpfMonthlyRuleParameters } from "./taxService.js";
import { lastBusinessDayOfMonth } from "../domain/businessCalendar.js";

// ---------------------------------------------------------------------------
// Carnê-leão mensal (recolhimento mensal obrigatório do IRPF)
// Reaproveita o motor IRPF mensal versionado (tabela progressiva + redução
// Lei 15.270/2025, PR #51). Fontes: Receita Federal, "Carnê-Leão — Como
// pagar" (gov.br/receitafederal): tabela mensal sobre o rendimento total do
// mês menos deduções de livro-caixa, dependentes, previdência oficial e
// pensão alimentícia; vencimento no último dia útil do mês subsequente;
// DARF código de receita 0190, período de apuração = último dia do mês do
// recebimento; DARF inferior a R$ 10,00 não é gerado e o valor é somado ao
// imposto do mês seguinte.
// Desconto simplificado mensal (Lei 9.250/1995, art. 4º, §2º) pode
// substituir as deduções legais quando mais benéfico; modo padrão "best"
// escolhe o maior, como no motor IRPF. Sem ele, rendimentos de R$ 5.000
// não zerariam com a redução máxima de R$ 312,89.
// Vencimento usa o calendário de dias úteis da spec 016 (feriados nacionais).
// ---------------------------------------------------------------------------

export type CarneLeaoInput = {
  year: number;
  month: number; // 1-12, mês do recebimento
  incomeFromIndividuals?: number; // rendimentos de pessoa física
  incomeFromAbroad?: number; // rendimentos do exterior (já convertidos p/ BRL)
  rentIncome?: number; // aluguel recebido de pessoa física
  livroCaixaExpenses?: number; // despesas da atividade (livro-caixa)
  officialSocialSecurity?: number; // previdência oficial (INSS)
  alimonyPaid?: number; // pensão alimentícia judicial/homologada
  dependents?: number;
  carriedFromPreviousMonth?: number; // imposto < R$ 10 acumulado do mês anterior
  deductionMode?: "best" | "simplified" | "legal";
};

const roundCents = (value: number) => Math.round(value * 100) / 100;

const finiteNonNegative = (value: unknown, name: string) => {
  const n = Number(value ?? 0);
  if (!Number.isFinite(n) || n < 0) throw new Error(`${name} must be a finite non-negative number`);
  return n;
};

const lastDayOfMonth = (year: number, month: number) => new Date(Date.UTC(year, month, 0));

const isoDate = (d: Date) => d.toISOString().slice(0, 10);

// Último dia útil do mês subsequente ao recebimento, com feriados
// nacionais (businessCalendar, spec 016) — não só fins de semana.
export function carneLeaoDueDate(year: number, month: number) {
  return lastBusinessDayOfMonth(month === 12 ? year + 1 : year, month === 12 ? 1 : month + 1);
}

export function calculateCarneLeaoMonthly(input: CarneLeaoInput, rule: IrpfMonthlyRuleParameters) {
  const year = Number(input.year);
  const month = Number(input.month);
  if (!Number.isInteger(year) || year < 2000 || year > 2100) throw new Error("year must be an integer between 2000 and 2100");
  if (!Number.isInteger(month) || month < 1 || month > 12) throw new Error("month must be between 1 and 12");

  const incomeFromIndividuals = finiteNonNegative(input.incomeFromIndividuals, "incomeFromIndividuals");
  const incomeFromAbroad = finiteNonNegative(input.incomeFromAbroad, "incomeFromAbroad");
  const rentIncome = finiteNonNegative(input.rentIncome, "rentIncome");
  const grossIncome = roundCents(incomeFromIndividuals + incomeFromAbroad + rentIncome);

  const livroCaixaExpenses = finiteNonNegative(input.livroCaixaExpenses, "livroCaixaExpenses");
  const officialSocialSecurity = finiteNonNegative(input.officialSocialSecurity, "officialSocialSecurity");
  const alimonyPaid = finiteNonNegative(input.alimonyPaid, "alimonyPaid");
  const carriedFromPreviousMonth = roundCents(finiteNonNegative(input.carriedFromPreviousMonth, "carriedFromPreviousMonth"));

  const irpf = calculateIrpfMonthly(
    {
      grossIncome,
      dependents: input.dependents ?? 0,
      otherDeductions: roundCents(livroCaixaExpenses + officialSocialSecurity + alimonyPaid),
      deductionMode: input.deductionMode ?? "best",
      year,
      month
    },
    rule
  );

  const totalTax = roundCents(irpf.taxDue + carriedFromPreviousMonth);
  // DARF mínimo de R$ 10,00: abaixo disso não gera DARF e acumula p/ o mês seguinte.
  const darfAmount = totalTax >= 10 ? totalTax : 0;
  const carryToNextMonth = totalTax >= 10 ? 0 : totalTax;

  return {
    referenceYear: year,
    referenceMonth: month,
    income: { fromIndividuals: roundCents(incomeFromIndividuals), fromAbroad: roundCents(incomeFromAbroad), rent: roundCents(rentIncome), grossIncome },
    deductions: {
      livroCaixaExpenses: roundCents(livroCaixaExpenses),
      officialSocialSecurity: roundCents(officialSocialSecurity),
      alimonyPaid: roundCents(alimonyPaid),
      dependents: irpf.dependents,
      legalDeductions: irpf.legalDeductions,
      simplifiedDiscount: irpf.simplifiedDiscount,
      deductionModeApplied: irpf.deductionModeApplied,
      deductionApplied: irpf.deductionApplied
    },
    taxableBase: irpf.taxableBase,
    bracket: irpf.bracket,
    taxBeforeReduction: irpf.taxBeforeReduction,
    reduction: irpf.reduction,
    taxDue: irpf.taxDue,
    carriedFromPreviousMonth,
    totalTax,
    darf: {
      revenueCode: "0190",
      assessmentPeriodEnd: isoDate(lastDayOfMonth(year, month)),
      dueDate: carneLeaoDueDate(year, month),
      amount: darfAmount,
      generated: darfAmount > 0
    },
    carryToNextMonth,
    effectiveRate: irpf.effectiveRate,
    disclaimer:
      "Carnê-leão calculado pela tabela mensal e redução da regra versionada, com deduções legais (livro-caixa, previdência oficial, pensão e dependentes) ou desconto simplificado, o maior. Vencimento no último dia útil do mês subsequente, com feriados nacionais. Não substitui o Carnê-Leão Web da Receita Federal, contador nem o ajuste anual."
  };
}
