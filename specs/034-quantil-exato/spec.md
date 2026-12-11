# 034 — Mecânica pura de quantil exato (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded: módulo puro
`src/domain/quantile.ts` + golden sintéticos `tests/quantile.test.ts`,
em branch própria sobre a base `b3d77c5`, sem empilhar as specs
016–033 (branches paralelas). Não-colisão conferida na base:
`quantil|percentil|quantile` sem ocorrência (a 033 lista quantil
interpolado como fora-de-escopo; esta fatia é esse próximo passo).
Títulos dos PRs abertos não conferidos (`gh` sem autenticação, como
nas specs 024–033) — conferência pendente antes de qualquer PR.

**Isto é só estatística descritiva, não regra alguma.** Valores e p
são parâmetros do chamador; nenhum valor legal está hardcoded. O que
entra na amostra, em que janela, com que exclusões, qual p, qual
método e qual arredondamento oficial são decisões do gate V-01..V-06
(fonte oficial + contador).

## Objetivo
Pré-requisito mecânico reutilizável e exato (BigInt, sem float) para
fluxos futuros que precisem de quantil/percentil, separado da seleção
da regra (`.agents/skills/tax-rule-verification/SKILL.md`). Erros
clássicos evitados: p em float (0.1 não é exato), método implícito
(nearest-rank vs. interpolação divergem), mutar a amostra ao ordenar,
perder centavos além de 2^53.

## Contrato
- Entrada exata `{ valuesCents, quantileNumerator,
  quantileDenominator, method, rounding }`, sem chave extra/ausente e
  sem padrão: `method` (`nearest-rank|linear`) e `rounding`
  (`truncate|ceil|floor|half-up|half-even`) obrigatórios.
- p = numerador/denominador `bigint`, denominador > 0, p em [0,1],
  teto de sanidade 128 bits por parte. p não precisa vir reduzido.
- `valuesCents`: 1..1.000 itens `bigint` com sinal, teto 256 bits.
  Nada convertido/descartado/deduplicado; duplicados e zeros contam;
  entrada do chamador nunca mutada.
- `nearest-rank`: menor valor com pelo menos p da amostra ≤ ele
  (rank = ceil(p·n)); p=0 é o mínimo, p=1 é o máximo.
- `linear`: posição exata p·(n−1) sobre a ordenada, interpolação
  racional exata entre vizinhos, exposta reduzida como
  `exactNumerator/exactDenominator` junto de `sortedValuesCents` e
  `lowerIndex/upperIndex` para auditoria sem re-derivar.
- Arredondamento com sinal explícito: `truncate` direção a zero,
  `ceil` +∞, `floor` −∞, `half-up` mais próximo/empate longe de
  zero, `half-even` mais próximo/empate para o par.
- Malformado lança `TypeError`/`RangeError`; nada corrigido/saturado.
  Determinístico, sem locale/aleatoriedade.

## Fora de escopo (v1)
- Endpoint, migration, seed, UI e qualquer integração.
- Janela/período, exclusões, seleção de regime e escolha de p — gate.
- Outros métodos (ex.: Hazen, Weibull, midpoint), média móvel,
  geométrica/harmônica e desvio — fatia própria se uso real exigir.

## Gate de verificação — V-01..V-06 (pendente, bloqueia uso real)
- V-01: fluxo alvo e fundamento (norma/fonte oficial que exige quantil).
- V-02: amostra, janela, exclusões e p contra fonte/exemplos oficiais.
- V-03: método oficial (nearest-rank vs. interpolação) e arredondamento.
- V-04: janela de valores aceitável e tetos no fluxo real.
- V-05: comportamento de erro no contexto (rejeitar vs. sinalizar).
- V-06: revisão e sign-off de contador sobre V-01..V-05.

## Verification
Golden sintéticos G1–G9 em `tests/quantile.test.ts` (extremos,
interpolação .5, divergência nearest-rank×linear, fração reduzida,
sinal nos modos direcionais, duplicados/zeros, malformado, >2^53,
varredura min≤quantil≤max/monotonicidade em p/permutação). Valores
inventados, sem alegação de regra. Rodar `npm run check`/`npm test`
(AGENTS.md) quando houver `package-lock`/dependências.
