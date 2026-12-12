# Carnê-leão mensal 2026 — recolhimento mensal obrigatório

## Status
Implemented 2026-12-11, stacked on PR #51 (`feat/irpf-mensal-2026`).
Second IRPF slice toward the 4.5/5 automated IR/MEI platform goal.
Merge order: #51 first, then this PR (base retargets to `main`).

## Rule (reuses versioned IRPF rule, source-traceable)
- Reuses rule `IRPF_MENSAL_2026` v2026.1 from PR #51 (tabela progressiva
  mensal 2026, Lei 15.191/2025; redução Lei 15.270/2025). No new legal
  amounts in code; mechanics only.
- Source: Receita Federal, "Carnê-Leão — Como pagar"
  (https://www.gov.br/receitafederal/pt-br/assuntos/meu-imposto-de-renda/pagamento/carne-leao/pagar):
  tabela mensal sobre o rendimento total do mês menos deduções de
  livro-caixa, dependentes, previdência oficial e pensão alimentícia;
  vencimento até o último dia útil do mês subsequente ao recebimento;
  DARF código de receita 0190, período de apuração = último dia do mês
  do recebimento; DARF inferior a R$ 10,00 não é gerado e o valor é
  somado ao imposto do mês seguinte.

## Mechanics
- `calculateCarneLeaoMonthly` in `src/services/carneLeaoService.ts`:
  income split (pessoa física / exterior já convertido / aluguel de PF),
  legal deductions (livro-caixa + previdência oficial + pensão +
  dependentes × dedução da regra) or the monthly simplified discount
  (Lei 9.250/1995, art. 4º, §2º), whichever is larger by default
  (`deductionMode: best|simplified|legal`), via `calculateIrpfMonthly`.
  Without the simplified discount, R$ 5.000 of income would not zero
  out under the R$ 312,89 maximum reduction. Output includes DARF block (0190, assessment period end,
  due date, amount, generated flag) and `carryToNextMonth`.
- Due date skips weekends only; national holidays are not modeled yet
  (documented in output disclaimer).
- Endpoint `POST /api/tax/irpf/carne-leao` (auth + calculation rate
  limit), rule resolved by period; audited via `recordTaxCalculation`
  when `companyId` is provided, same pattern as `/irpf/monthly`.

## Golden vectors
- R$ 8.000 PF, livro-caixa R$ 1.000, INSS R$ 500, 1 dependente →
  base R$ 6.310,41, DARF R$ 826,63, venc. 2026-02-27 (28/02 é sábado).
- R$ 6.000 exterior sem deduções → desconto simplificado, base
  R$ 5.392,80, imposto R$ 574,29, redução R$ 179,75, DARF R$ 394,54.
- Imposto R$ 5,34 (< R$ 10) → sem DARF, acumula; mês seguinte com
  acumulado → DARF R$ 10,68.

## Tests
`tests/carneLeao2026.test.ts`: golden vectors, zero-tax ceiling,
DARF mínimo/acúmulo, vencimento com virada de ano, deduções acima do
rendimento, entradas inválidas.

## Out of scope / next
Conversão cambial de rendimentos do exterior (cotação BCB), feriados
nacionais no vencimento, multa/juros de atraso (0,33%/dia até 20% +
Selic), ajuste anual, ganho de capital, revisão de contador registrada.
