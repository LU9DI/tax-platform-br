# 120 — Numero de impacto nos expostos exato (modulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/numeroImpactoExpostosExato.ts` + golden
`tests/numeroImpactoExpostosExato.test.ts`, branch propria sobre
`b3d77c5`, sem empilhar specs 016-119 (branches paralelas).
Titulos de PRs abertos nao conferidos (`gh` sem auth).

**So estatistica descritiva, nao regra nem aliquota.**
Contagens TP, TN, FP, FN (bigint >= 0):
riscoPos = TP/(TP+FN), riscoNeg = FP/(FP+TN);
AR_e = riscoPos - riscoNeg; EIN = 1/AR_e.
Distinto do PIN (spec 118, reciproco do PAR populacional) e
do NNT (spec 111, intervencao): aqui e o numero de expostos
por caso atribuivel entre os expostos; |EIN| >= 1 sempre que
definido. AR_e = 0 e indefinido e lanca `RangeError`, nunca
disfarca de 0; sinal preservado; causalidade nao assumida.
Fracao reduzida (den > 0, sinal no numerador), sem float,
sem limiar hardcoded. Indefinido se TP+FN=0 ou FP+TN=0:
lanca `RangeError`.

## Contrato
- Entrada exata `{ truePositives, trueNegatives,
  falsePositives, falseNegatives, scaleDigits, rounding }`,
  sem chave extra/ausente/padrao; `scaleDigits` 0..18;
  contagens bigint >= 0 (teto 64 bits); grupos acima > 0
  obrigatorios; entrada nunca mutada.
- Saida auditavel: EIN reduzido (den > 0), AR_e/Pe/riscoPop/
  riscoPos/riscoNeg reduzidos, numerador/denominador brutos,
  total, escalado com `isExactScaled`, classificacao
  negative/positive e as contagens.
  Arredondamento obrigatorio sem padrao, definido p/ sinal:
  truncate (p/ zero), floor (p/ -inf), ceil (p/ +inf),
  half-up (empate p/ longe de zero), half-even (empate p/ par).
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
Golden G1-G9 sinteticos (positivo, negativo, AR_e zero lanca,
FP=0, invariancia x10, assimetrico, arredondamento c/ sinal,
identidade EIN*AR_e=1 e |EIN|>=1, malformados/indefinidos).
`npm run check`/`npm test` quando houver
`package-lock`/dependencias (AGENTS.md).
