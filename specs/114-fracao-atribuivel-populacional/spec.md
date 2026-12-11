# 114 — Fracao atribuivel populacional exata (modulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/fracaoAtribuivelPopulacionalExata.ts` + golden
`tests/fracaoAtribuivelPopulacionalExata.test.ts`, branch propria sobre
`b3d77c5`, sem empilhar specs 016-113 (branches paralelas).
Titulos de PRs abertos nao conferidos (`gh` sem auth).

**So estatistica descritiva, nao regra nem aliquota.**
Contagens TP, TN, FP, FN (bigint >= 0):
riscoPop = (TP+FP)/total, riscoNeg = FP/(FP+TN);
fracao atribuivel populacional (Levin)
PAF = (riscoPop - riscoNeg)/riscoPop
    = Pe(RR-1)/(1+Pe(RR-1)), Pe=(TP+FN)/total,
logo <= 1 (sem piso). Distinta da fracao nos expostos
1-1/RR (spec 113): pondera pela prevalencia da exposicao.
Sinal preservado; interpretacao causal/beneficio/dano nao
e assumida aqui. RR reduzido (null quando FP=0, pois RR e
infinito), Pe, riscoPop e riscoNeg reduzidos tambem expostos.
Fracao reduzida (den > 0, sinal no numerador), sem float,
sem limiar hardcoded. Indefinido se TP+FN=0, FP+TN=0 ou
TP+FP=0 (riscoPop=0): lanca `RangeError`, nunca disfarca
de 0 nem de infinito. TP=0 e valido (difere da 113) e
FP=0 da PAF=1 quando TP>0.

## Contrato
- Entrada exata `{ truePositives, trueNegatives,
  falsePositives, falseNegatives, scaleDigits, rounding }`,
  sem chave extra/ausente/padrao; `scaleDigits` 0..18;
  contagens bigint >= 0 (teto 64 bits); grupos acima > 0 e
  TP+FP > 0 obrigatorios; entrada nunca mutada.
- Saida auditavel: PAF reduzida (den > 0), RR reduzido,
  Pe/riscoPop/riscoNeg reduzidos, numerador/denominador
  brutos, total, escalado com `isExactScaled`,
  classificacao negative/zero/positive e as contagens.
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
Golden G1-G9 sinteticos (positivo, negativo, zero, extremo 1 e
TP=0 valido, escala, assimetrico, arredondamento c/ sinal,
identidade de Levin/limites, malformados/indefinidos).
`npm run check`/`npm test` quando houver
`package-lock`/dependencias (AGENTS.md).
