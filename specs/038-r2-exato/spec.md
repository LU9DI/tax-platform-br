# 038 — Mecânica pura de R² exato (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded: módulo puro
`src/domain/rSquared.ts` + golden sintéticos `tests/rSquared.test.ts`,
em branch própria sobre a base `b3d77c5`, sem empilhar as specs
016–037 (branches paralelas). Não-colisão conferida na base: sem
módulo de R²/coeficiente de determinação. Títulos dos PRs abertos não
conferidos (`gh` sem autenticação, como nas specs 024–037) —
conferência pendente antes de qualquer PR.

**Isto é só estatística descritiva, não regra alguma.** Valores são
parâmetros do chamador; nenhum valor legal está hardcoded. O que
entra nos pares, em que janela, com que exclusões, limiar de
aceitação e arredondamento oficial são decisões do gate V-01..V-06
(fonte oficial + contador).

## Objetivo
Pré-requisito mecânico reutilizável e exato (BigInt, sem float) para
medir ajuste linear entre duas séries pareadas, separado da seleção
da regra (`.agents/skills/tax-rule-verification/SKILL.md`). R² é
racional exato — ao contrário da correlação r, não exige raiz
irracional; o sinal da associação é exposto à parte. Erros clássicos
evitados: float, R² fora de [0,1] por arredondamento, inventar valor
com série constante (0/0), arredondamento implícito, perder centavos
além de 2^53.

## Contrato
- Entrada exata `{ xsCents, ysCents, rounding }`, sem chave
  extra/ausente e sem padrão: `rounding`
  (`truncate|ceil|floor|half-up|half-even`) obrigatório.
- `xsCents`/`ysCents`: mesmo comprimento, 2..1.000 pares `bigint`
  com sinal, teto 256 bits por valor. Nada convertido/descartado/
  deduplicado/reordenado; duplicados e zeros contam; entradas do
  chamador nunca mutadas.
- Exato racional: com A = n·Sxy − Sx·Sy, Bx = n·Sxx − Sx²,
  By = n·Syy − Sy², R² = A²/(Bx·By) ∈ [0,1] (Cauchy–Schwarz),
  exposto reduzido (denominador > 0). x ou y constante (Bx=0 ou
  By=0) lança `RangeError` — R² indefinido, nunca inventado.
- `rSquaredPpm` = R²×1.000.000 arredondado pela convenção pedida
  (≥0; `truncate`/`floor` a zero, `ceil` +∞, `half-up` empate para
  cima, `half-even` ao par). `associationSign` ∈ {-1,0,1} é o sinal
  de A. Somas `sumXCents`, `sumYCents`, `sumXXCents`, `sumYYCents`,
  `sumCrossCents` expostas para auditoria.
- Malformado lança `TypeError`/`RangeError`; nada corrigido/saturado.
  Determinístico, sem locale/aleatoriedade.

## Fora de escopo (v1)
- Endpoint, migration, seed, UI e qualquer integração.
- Janela/período, exclusões, limiar de aceitação — gate.
- Correlação r (raiz irracional), R² ajustado, regressão
  múltipla/ponderada — fatia própria se uso real exigir.

## Gate de verificação — V-01..V-06 (pendente, bloqueia uso real)
- V-01: fluxo alvo e fundamento (norma/fonte oficial que exige R²).
- V-02: pares, janela e exclusões contra fonte/exemplos oficiais.
- V-03: unidade oficial (ppm vs. fração) e arredondamento.
- V-04: janela de valores aceitável e tetos no fluxo real.
- V-05: comportamento de erro no contexto (rejeitar vs. sinalizar).
- V-06: revisão e sign-off de contador sobre V-01..V-05.

## Verification
Golden sintéticos G1–G9 em `tests/rSquared.test.ts` (ajuste perfeito
positivo/negativo, clássico 27/28, associação zero, constantes
lançam, invariâncias, escala, modos de arredondamento, malformado,
>2^53 e varredura R²∈[0,1]). Valores inventados, sem alegação de
regra. Rodar `npm run check`/`npm test` (AGENTS.md) quando houver
`package-lock`/dependências.
