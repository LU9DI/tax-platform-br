# Integração specs 016–116 (2026-12-11)

Integra na main a spec 016 (PR #53) e as specs locais 017–116.
Módulos puros em `src/domain/` com testes golden; uso real segue
bloqueado pelo gate V-01..V-06 (fonte oficial + revisão de contador).
Nenhuma regra/alíquota oficial é afirmada por estes módulos.

## Revisão de duplicidades
- 078 duplicada: P90/P10 (`decileRatio`) e Wolfson (`wolfsonIndex`)
  são conceitos distintos; Wolfson renumerada para `078b-wolfson`.
- Kakwani duplicado (069 e 081): mesmo índice, APIs distintas
  (entries vs arrays paralelos). 081 mantida como `kakwani081.ts`.
- Desvio médio absoluto duplicado (044 e 064): mesmo conceito,
  064 tem `scaleDigits`. 064 mantida como `meanDeviation.ts`
  (função `meanDeviation`), 044 segue `meanAbsoluteDeviation.ts`.
- Imports de teste normalizados de `.ts` para `.js` (NodeNext/tsc).
