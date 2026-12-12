# IRPF Mensal 2026 — tabela progressiva + redução

## Status
Implemented 2026-12-11. First IRPF slice toward the 4.5/5 goal
(automated IR/MEI platform). Monthly calculation only; carnê-leão,
annual adjustment (ajuste anual), capital gains and exempt/exclusive
income remain backlog.

## Rule (versioned, source-traceable)
- Code `IRPF_MENSAL_2026`, version `2026.1`, effective 2026-01-01..2026-12-31,
  seeded by `migrations/20261211_113_irpf_mensal_2026_rule.sql`.
- Legal amounts live only in `tax_rules.parameters`; code applies mechanics.
- Sources: Receita Federal — tabela progressiva mensal 2026
  (Lei 15.191/2025): isento até R$ 2.428,80; 7,5% ded. R$ 182,16;
  15% ded. R$ 394,16; 22,5% ded. R$ 675,49; 27,5% ded. R$ 908,73;
  dependente R$ 189,59; desconto simplificado mensal R$ 607,20.
- Redução Lei 15.270/2025: rendimentos até R$ 5.000,00 → imposto zero
  (redução até R$ 312,89); R$ 5.000,01–R$ 7.350,00 → redução =
  R$ 978,62 − 0,133145 × rendimentos; acima de R$ 7.350,00 → sem redução.
  Reduction is capped at the tax due.

## Mechanics
- `calculateIrpfMonthly` in `src/services/taxService.ts`: deduction modes
  `best` (default, larger of simplified vs legal), `simplified`, `legal`;
  legal = otherDeductions (INSS, pensão judicial etc.) + dependents ×
  dependent deduction. Cent rounding at each step, explicit in output.
- Golden vector: R$ 6.000,00 simplified → base R$ 5.392,80, table tax
  R$ 574,29, reduction R$ 179,75, tax due R$ 394,54.
- Endpoint `POST /api/tax/irpf/monthly` (auth + calculation rate limit),
  rule resolved by period like MEI; audited via `recordTaxCalculation`
  when `companyId` is provided (IRPF is individual, so audit is optional
  in this slice — revisit when PF profiles get their own audit scope).

## Tests
`tests/irpfMonthly2026.test.ts`: golden vector, zero income, zero-tax
ceiling R$ 5.000, reduction boundary R$ 7.350, bracket boundaries,
best-mode selection both ways, high income, invalid inputs.

## Out of scope / next
Carnê-leão, ajuste anual, ganho de capital, rendimentos isentos/exclusivos,
13º salário, férias, PLR, revisão de domínio/contador registrada.
