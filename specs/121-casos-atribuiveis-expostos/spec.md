# 121 — Casos atribuiveis nos expostos exatos (modulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/casosAtribuiveisExpostosExato.ts` + golden
`tests/casosAtribuiveisExpostosExato.test.ts`, branch propria sobre
`b3d77c5`, sem empilhar specs 016-120 (branches paralelas).
Titulos de PRs abertos nao conferidos (`gh` sem auth).

**So estatistica descritiva, nao regra nem aliquota.**
Contagens TP, TN, FP, FN (bigint >= 0):
riscoPos = TP/(TP+FN), riscoNeg = FP/(FP+TN);
AR_e = riscoPos - riscoNeg;
casos = (TP+FN)*AR_e = TP - (TP+FN)*FP/(FP+TN)
      = (TP*TN - FN*FP)/(FP+TN).
Distinto dos casos populacionais (spec 119, escala com a
populacao total) e do EIN (spec 120, reciproco do AR_e):
aqui e a contagem fracionaria exata de casos atribuiveis
entre os expostos; escala com os expostos,
|casos| <= TP+FN, zero e valido, sinal preservado,
causalidade nao assumida.
Fracao reduzida (den > 0, sinal no numerador), sem float,
sem limiar hardcoded. Indefinido se TP+FN=0 ou FP+TN=0:
lanca `RangeError`.

## Contrato
- Entrada exata `{ truePositives, trueNegatives,
  falsePositives, falseNegatives, scaleDigits, rounding }`,
  sem chave extra/ausente/padrao; `scaleDigits` 0..18;
  contagens bigint >= 0 (teto 64 bits); grupos acima > 0
  obrigatorios; entrada nunca mutada.
- Saida auditavel: casos reduzidos (den > 0), AR_e/esperado
  nos expostos/Pe/riscoPop/riscoPos/riscoNeg reduzidos,
  expostos, numerador/denominador brutos, total, escalado
  com `isExactScaled`, classificacao negative/zero/positive
  e as contagens.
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
Golden G1-G9 sinteticos (positivo, negativo, zero valido,
FP=0, escala x10 nas contagens, assimetrico, arredondamento
c/ sinal, identidade casos=expostos*AR_e e |casos|<=expostos,
malformados/indefinidos).
`npm run check`/`npm test` quando houver
`package-lock`/dependencias (AGENTS.md).
