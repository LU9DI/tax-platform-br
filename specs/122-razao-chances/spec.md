# 122 — Razao de chances (odds ratio) exata (modulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/razaoChancesExata.ts` + golden
`tests/razaoChancesExata.test.ts`, branch propria sobre
`b3d77c5`, sem empilhar specs 016-121 (branches paralelas).
Titulos de PRs abertos nao conferidos (`gh` sem auth).

**So estatistica descritiva, nao regra nem aliquota.**
Contagens TP, TN, FP, FN (bigint >= 0):
OR = (TP/FN)/(FP/TN) = (TP*TN)/(FP*FN).
Distinto do risco relativo (spec 109, razao de riscos) e da
diferenca de riscos (spec 110): razao de chances, invariante
a escala das contagens, OR=1 e OR=0 (TP=0 ou TN=0) validos,
causalidade nao assumida. Sem correcao de Haldane-Anscombe
implicita: indefinido/infinito se FP=0 ou FN=0, lanca
`RangeError`. Fracao reduzida (den > 0), sem float, sem
limiar hardcoded.

## Contrato
- Entrada exata `{ truePositives, trueNegatives,
  falsePositives, falseNegatives, scaleDigits, rounding }`,
  sem chave extra/ausente/padrao; `scaleDigits` 0..18;
  contagens bigint >= 0 (teto 64 bits); FP,FN > 0
  obrigatorios; entrada nunca mutada.
- Saida auditavel: OR reduzido, inverso reduzido (nulo se
  OR=0), chance nos positivos (TP/FN), Pe/riscoPop/riscoPos/
  riscoNeg reduzidos, numerador/denominador brutos, total,
  escalado com `isExactScaled`, classificacao
  below-one/equal-one/above-one e as contagens. (Chance nos
  negativos FP/TN omitida: TN pode ser 0 com OR valido.)
  Arredondamento obrigatorio sem padrao: truncate/floor
  (OR >= 0), ceil, half-up (empate p/ longe de zero),
  half-even (empate p/ par).
- Malformado lanca `TypeError`/`RangeError`.

## Fora de escopo
Endpoint, migration, UI, integracao; definicao oficial de
classe, janela, desfecho, exposicao e interpretacao sao fatias
proprias (gate).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 populacao/janela/exclusoes;
V-03 escala/arredondamento oficiais; V-04 tetos no fluxo real;
V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1-G9 sinteticos (acima/abaixo/igual a 1, TP=0,
invariancia de escala, assimetrico, arredondamento,
identidades OR*inverso=1 e produtos cruzados,
malformados/indefinidos).
`npm run check`/`npm test` quando houver
`package-lock`/dependencias (AGENTS.md).
