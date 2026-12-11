# 116 — Fracao prevenida populacional exata (modulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/fracaoPrevenidaPopulacionalExata.ts` + golden
`tests/fracaoPrevenidaPopulacionalExata.test.ts`, branch propria sobre
`b3d77c5`, sem empilhar specs 016-115 (branches paralelas).
Titulos de PRs abertos nao conferidos (`gh` sem auth).

**So estatistica descritiva, nao regra nem aliquota.**
Contagens TP, TN, FP, FN (bigint >= 0):
riscoPop = (TP+FP)/total, riscoNeg = FP/(FP+TN);
fracao prevenida populacional
PFpop = (riscoNeg - riscoPop)/riscoNeg
      = 1 - riscoPop/riscoNeg,
logo < 1 estrito quando definida (riscoPop > 0 pois FP > 0;
sem piso, riscoPop/riscoNeg grande da PFpop muito negativa).
Distinta da fracao prevenida nos expostos 1-RR (spec 115) e
da atribuivel populacional (spec 114): referencia e o risco
dos nao expostos aplicado a populacao inteira, ponderando a
prevalencia da exposicao Pe=(TP+FN)/total.
Sinal preservado; interpretacao causal/beneficio/dano nao
e assumida aqui. RR, Pe, riscoPop e riscoNeg reduzidos expostos.
Fracao reduzida (den > 0, sinal no numerador), sem float,
sem limiar hardcoded. Indefinido se TP+FN=0, FP+TN=0 ou
FP=0 (riscoNeg=0): lanca `RangeError`, nunca disfarca
de 0 nem de infinito. TP=0 e valido (PFpop < 1, difere da 115).

## Contrato
- Entrada exata `{ truePositives, trueNegatives,
  falsePositives, falseNegatives, scaleDigits, rounding }`,
  sem chave extra/ausente/padrao; `scaleDigits` 0..18;
  contagens bigint >= 0 (teto 64 bits); grupos acima > 0 e
  FP > 0 obrigatorios; entrada nunca mutada.
- Saida auditavel: PFpop reduzida (den > 0), RR/Pe/riscoPop/
  riscoNeg reduzidos, numerador/denominador brutos, total,
  escalado com `isExactScaled`, classificacao
  negative/zero/positive e as contagens.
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
Golden G1-G9 sinteticos (positivo, negativo, zero, TP=0 sem
extremo 1, escala, assimetrico, arredondamento c/ sinal,
identidade PFpop=1-riscoPop/riscoNeg e PFpop<1,
malformados/indefinidos).
`npm run check`/`npm test` quando houver
`package-lock`/dependencias (AGENTS.md).
