# 063 — Diferença média absoluta pareada exata (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/meanPairwiseDifference.ts` + golden
`tests/meanPairwiseDifference.test.ts`, branch própria sobre `b3d77c5`,
sem empilhar specs 016–062 (branches paralelas).
Títulos de PRs abertos não conferidos (`gh` sem auth, como 024–062).

**Só estatística descritiva, não regra.** Δ = média de |xi−xj| sobre
pares não ordenados i<j (Gini mean difference), em centavos, racional
exato reduzido. Difere de Gini (055, relativo à média), MAD (044,
desvio da mediana) e desvio-padrão (045, quadrático): aqui é distância
absoluta média entre dois registros sorteados, auditável via
`totalPairwiseDifference`/`pairCount`. Série pode ter sinais (saldos).
n=1: sem pares, Δ=0 por definição, `pairCount=0` expõe isso.
População, janela, escala e arredondamento oficiais: gate.

## Contrato
- Entrada exata `{ valuesCents, scaleDigits, rounding }`, sem chave
  extra/ausente/padrão; `scaleDigits` 0..18.
- Série de 1..1.000 `bigint` (sinais permitidos), teto 256 bits em
  módulo; duplicados contam; entrada nunca mutada. Cálculo O(n log n)
  sobre cópia ordenada: Σ_{i<j}(xj−xi) = Σ_i xi·(2i−n+1).
- Saída auditável: Δ reduzido, escalado com `isExactScaled`, total
  pareado, nº de pares, média, soma, ordenados, min/max/amplitude.
  Arredondamento: truncate/floor→baixo, ceil→cima, half-up empate
  p/ cima, half-even empate par (Δ ≥ 0 sempre).
- Malformado lança `TypeError`/`RangeError`. Nada corrigido/saturado.

## Fora de escopo
Endpoint, migration, UI, integração; ponderação, janelas e população
oficiais são fatias próprias (gate).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 população/janela/exclusões;
V-03 escala/arredondamento oficiais; V-04 tetos no fluxo real;
V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1–G9 sintéticos (inclui força bruta O(n²) em G7).
`npm run check`/`npm test` quando houver `package-lock`/dependências
(AGENTS.md).
