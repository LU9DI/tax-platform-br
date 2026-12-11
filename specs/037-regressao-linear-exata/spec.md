# 037 — Mecânica pura de regressão linear exata (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded: módulo puro
`src/domain/linearRegression.ts` + golden sintéticos
`tests/linearRegression.test.ts`, em branch própria sobre a base
`b3d77c5`, sem empilhar as specs 016–036 (branches paralelas).
Não-colisão conferida na base: `regress` só aparece como "regression
checks"/comentário de teste, sem módulo de regressão linear.
Títulos dos PRs abertos não conferidos (`gh` sem autenticação, como
nas specs 024–036) — conferência pendente antes de qualquer PR.

**Isto é só estatística descritiva, não regra alguma.** Valores são
parâmetros do chamador; nenhum valor legal está hardcoded. O que
entra nos pares, em que janela, com que exclusões e qual
arredondamento oficial são decisões do gate V-01..V-06 (fonte
oficial + contador).

## Objetivo
Pré-requisito mecânico reutilizável e exato (BigInt, sem float) para
fluxos futuros que precisem de tendência linear (mínimos quadrados)
entre duas séries pareadas, separado da seleção da regra
(`.agents/skills/tax-rule-verification/SKILL.md`). Erros clássicos
evitados: float/cancelamento, perder o sinal, inventar inclinação
com x constante, arredondamento implícito, perder centavos além de
2^53. Tipo populacional/amostral não entra: cancela na razão
covariância/variância. Correlação/R² ficam fora: exigem raiz
(em geral irracional) e convenção própria de aproximação.

## Contrato
- Entrada exata `{ xsCents, ysCents, rounding }`, sem chave
  extra/ausente e sem padrão: `rounding`
  (`truncate|ceil|floor|half-up|half-even`) obrigatório.
- `xsCents`/`ysCents`: mesmo comprimento, 2..1.000 pares `bigint`
  com sinal, teto 256 bits por valor. Nada convertido/descartado/
  deduplicado/reordenado; duplicados e zeros contam; entradas do
  chamador nunca mutadas.
- Exato racional: slope = (n·Sxy − Sx·Sy)/(n·Sxx − Sx²),
  denominador ≥ 0; x constante (denominador 0) lança `RangeError`.
  Intercepto = ȳ − slope·x̄ exato. Ambos expostos reduzidos
  (denominador > 0), junto das médias exatas reduzidas e de
  `sumXCents`, `sumYCents`, `sumXXCents`, `sumCrossCents`.
- Inteiros arredondados pela convenção pedida: `slopePpm`
  (slope×1.000.000, adimensional) e `interceptCents` (centavos);
  sinal preservado nas direções (`truncate` a zero, `ceil` +∞,
  `floor` −∞, `half-up` empate longe de zero, `half-even` ao par).
- Malformado lança `TypeError`/`RangeError`; nada corrigido/saturado.
  Determinístico, sem locale/aleatoriedade.

## Fora de escopo (v1)
- Endpoint, migration, seed, UI e qualquer integração.
- Janela/período, exclusões, seleção de regime — gate.
- Correlação, R², erro-padrão, intervalos, regressão múltipla/
  ponderada/robusta — fatia própria se uso real exigir.

## Gate de verificação — V-01..V-06 (pendente, bloqueia uso real)
- V-01: fluxo alvo e fundamento (norma/fonte oficial que exige regressão).
- V-02: pares, janela e exclusões contra fonte/exemplos oficiais.
- V-03: unidade oficial (ppm vs. fração) e arredondamento.
- V-04: janela de valores aceitável e tetos no fluxo real.
- V-05: comportamento de erro no contexto (rejeitar vs. sinalizar).
- V-06: revisão e sign-off de contador sobre V-01..V-05.

## Verification
Golden sintéticos G1–G9 em `tests/linearRegression.test.ts` (reta
perfeita, resíduo clássico, negativa/horizontal/x constante,
invariâncias, escala, empate ppm/intercepto, frações/somas e reta
por (x̄,ȳ), malformado, >2^53 e varredura de resíduos somando zero).
Valores inventados, sem alegação de regra. Rodar `npm run check`/
`npm test` (AGENTS.md) quando houver `package-lock`/dependências.
