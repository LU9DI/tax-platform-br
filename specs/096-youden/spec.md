# 096 — Indice J de Youden exato (modulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/youdenExato.ts` + golden `tests/youdenExato.test.ts`,
branch propria sobre `b3d77c5`, sem empilhar specs 016-095
(branches paralelas). Titulos de PRs abertos nao conferidos
(`gh` sem auth).

**So estatistica descritiva, nao regra nem aliquota.**
Contagens TP, TN, FP, FN (bigint >= 0):
J = sensibilidade + especificidade - 1
  = TP/(TP+FN) + TN/(TN+FP) - 1
  = (TP*TN-FP*FN)/((TP+FN)(TN+FP)) em [-1,1]:
1 perfeito (FP=FN=0), 0 sem discriminacao, <0 invertido.
Sensibilidade/especificidade auditaveis, fracoes reduzidas,
sem float, sem limiar hardcoded (nenhum ponto de corte
embutido; escolher corte e fatia propria).

## Contrato
- Entrada exata `{ truePositives, trueNegatives,
  falsePositives, falseNegatives, scaleDigits, rounding }`,
  sem chave extra/ausente/padrao; `scaleDigits` 0..18;
  contagens bigint >= 0 (teto 64 bits); totais de positivos
  (TP+FN) e negativos (TN+FP) > 0, senao J indefinido;
  entrada nunca mutada.
- Saida auditavel: J reduzido (den > 0), sensibilidade e
  especificidade reduzidas, totais por classe e geral,
  J escalado com `isExactScaled`, classificacao
  negative/zero/positive/perfect e as contagens.
  Arredondamento obrigatorio sem padrao, com sinal
  (truncate, floor, ceil, half-up p/ +inf, half-even).
- Malformado lanca `TypeError`/`RangeError`.

## Fora de escopo
Endpoint, migration, UI, integracao; definicao oficial de
classe positiva, janela e ponto de corte sao fatias
proprias (gate).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 populacao/janela/exclusoes;
V-03 escala/arredondamento oficiais; V-04 tetos no fluxo real;
V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1-G9 sinteticos (perfeito, zero, positivo, negativo/-1,
escala/troca de classes, assimetrico, arredondamento com
sinal, -1<=J<=1 e identidade, malformados).
`npm run check`/`npm test` quando houver
`package-lock`/dependencias (AGENTS.md).
