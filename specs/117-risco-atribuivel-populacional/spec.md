# 117 — Risco atribuivel populacional absoluto exato (modulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/riscoAtribuivelPopulacionalExato.ts` + golden
`tests/riscoAtribuivelPopulacionalExato.test.ts`, branch propria sobre
`b3d77c5`, sem empilhar specs 016-116 (branches paralelas).
Titulos de PRs abertos nao conferidos (`gh` sem auth).

**So estatistica descritiva, nao regra nem aliquota.**
Contagens TP, TN, FP, FN (bigint >= 0):
riscoPop = (TP+FP)/total, riscoNeg = FP/(FP+TN);
risco atribuivel populacional absoluto
PAR = riscoPop - riscoNeg, em (-1,1) estrito quando definido
(extremos exigiriam grupo vazio).
Distinto da diferenca de riscos expostos vs nao expostos
(spec 110, riscoPos-riscoNeg) e da fracao atribuivel
populacional relativa (spec 114, PAR/riscoPop): aqui e a
diferenca absoluta contra o risco dos nao expostos aplicado
a populacao inteira, ponderando a prevalencia da exposicao
Pe=(TP+FN)/total. FP=0 e valido (riscoNeg=0, PAR=riscoPop<1;
difere das specs 114/116, onde FP=0 e indefinido). Por isso
RR nao e exposto (indefinido com FP=0); Pe, riscoPop,
riscoPos e riscoNeg reduzidos sao expostos.
Sinal preservado; interpretacao causal/beneficio/dano nao
e assumida aqui. Fracao reduzida (den > 0, sinal no
numerador), sem float, sem limiar hardcoded. Indefinido se
TP+FN=0 ou FP+TN=0: lanca `RangeError`, nunca disfarca de 0.

## Contrato
- Entrada exata `{ truePositives, trueNegatives,
  falsePositives, falseNegatives, scaleDigits, rounding }`,
  sem chave extra/ausente/padrao; `scaleDigits` 0..18;
  contagens bigint >= 0 (teto 64 bits); grupos acima > 0
  obrigatorios; entrada nunca mutada.
- Saida auditavel: PAR reduzido (den > 0), Pe/riscoPop/
  riscoPos/riscoNeg reduzidos, numerador/denominador brutos,
  total, escalado com `isExactScaled`, classificacao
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
Golden G1-G9 sinteticos (positivo, negativo, zero, FP=0
valido sem extremo 1, escala, assimetrico, arredondamento
c/ sinal, identidade PAR=riscoPop-riscoNeg e |PAR|<1,
malformados/indefinidos).
`npm run check`/`npm test` quando houver
`package-lock`/dependencias (AGENTS.md).
