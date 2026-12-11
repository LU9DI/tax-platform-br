# 103 — Acuracia balanceada (balanced accuracy) exata (modulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/acuraciaBalanceadaExata.ts` + golden
`tests/acuraciaBalanceadaExata.test.ts`, branch propria sobre
`b3d77c5`, sem empilhar specs 016-102 (branches paralelas).
Titulos de PRs abertos nao conferidos (`gh` sem auth).

**So estatistica descritiva, nao regra nem aliquota.**
Contagens TP, TN, FP, FN (bigint >= 0):
BA = (sensibilidade + especificidade)/2
   = (TP/(TP+FN) + TN/(TN+FP))/2 em [0,1]:
1 sem erros, 0 so com erros, 1/2 quando sens+esp=1.
Corrige a ressalva da spec 102: nao e dominada pela classe
majoritaria (media simples das taxas por classe).
Complemento auditavel: 1-BA. Sensibilidade e especificidade
reduzidas tambem expostas. Fracao reduzida, sem float,
sem limiar hardcoded.
Se TP+FN=0 ou TN+FP=0, BA e indefinida: lanca `RangeError`,
nunca retorna 0/1/1/2 disfarcado.

## Contrato
- Entrada exata `{ truePositives, trueNegatives,
  falsePositives, falseNegatives, scaleDigits, rounding }`,
  sem chave extra/ausente/padrao; `scaleDigits` 0..18;
  contagens bigint >= 0 (teto 64 bits);
  TP+FN>0 e TN+FP>0 obrigatorios; entrada nunca mutada.
- Saida auditavel: BA reduzida (den > 0), complemento
  reduzido, sensibilidade/especificidade reduzidas,
  BA escalada com `isExactScaled`, classificacao
  zero/below-half/half/above-half/one e as contagens.
  Arredondamento obrigatorio sem padrao
  (truncate, floor, ceil, half-up, half-even).
- Malformado lanca `TypeError`/`RangeError`.

## Fora de escopo
Endpoint, migration, UI, integracao; definicao oficial de
classe, janela e interpretacao sao fatias proprias (gate).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 populacao/janela/exclusoes;
V-03 escala/arredondamento oficiais; V-04 tetos no fluxo real;
V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1-G9 sinteticos (metade, acima, abaixo, um/zero,
escala, assimetrico desbalanceado, arredondamento,
identidades BA+complemento=1 e 2*BA=sens+esp,
malformados/indefinido).
`npm run check`/`npm test` quando houver
`package-lock`/dependencias (AGENTS.md).
