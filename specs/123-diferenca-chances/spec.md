# 123 — Diferenca de chances (odds difference) exata (modulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/diferencaChancesExata.ts` + golden
`tests/diferencaChancesExata.test.ts`, branch propria sobre
`b3d77c5`, sem empilhar specs 016-122 (branches paralelas).
Titulos de PRs abertos nao conferidos (`gh` sem auth).

**So estatistica descritiva, nao regra nem aliquota.**
Contagens TP, TN, FP, FN (bigint >= 0):
OD = TP/FN - FP/TN = (TP*TN - FP*FN)/(FN*TN).
Distinto da razao de chances (spec 122, quociente) e da
diferenca de riscos (spec 110, riscos em [0,1]): aqui e
diferenca de chances, sinal preservado, invariante a escala
das contagens, zero valido, causalidade nao assumida. Sem
correcao de Haldane-Anscombe implicita: indefinido se FN=0
ou TN=0, lanca `RangeError`. Fracao reduzida (den > 0, sinal
no numerador), sem float, sem limiar hardcoded.

## Contrato
- Entrada exata `{ truePositives, trueNegatives,
  falsePositives, falseNegatives, scaleDigits, rounding }`,
  sem chave extra/ausente/padrao; `scaleDigits` 0..18;
  contagens bigint >= 0 (teto 64 bits); FN,TN > 0
  obrigatorios; entrada nunca mutada.
- Saida auditavel: OD reduzido, chance nos positivos (TP/FN)
  e nos negativos (FP/TN), Pe/riscoPop/riscoPos/riscoNeg
  reduzidos, numerador/denominador brutos, total, escalado
  com `isExactScaled`, classificacao negative/zero/positive
  e as contagens. Arredondamento obrigatorio sem padrao,
  definido p/ sinal: truncate (p/ zero), floor (p/ -inf),
  ceil (p/ +inf), half-up (empate p/ longe de zero),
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
Golden G1-G9 sinteticos (positivo/negativo/zero, TP=0,
invariancia de escala, assimetrico, arredondamento com
sinal, identidade OD=chancePos-chanceNeg e sinal igual ao
de TP*TN-FP*FN, malformados/indefinidos).
`npm run check`/`npm test` quando houver
`package-lock`/dependencias (AGENTS.md).
