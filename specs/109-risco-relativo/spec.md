# 109 — Risco relativo exato (modulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/riscoRelativoExato.ts` + golden
`tests/riscoRelativoExato.test.ts`, branch propria sobre
`b3d77c5`, sem empilhar specs 016-108 (branches paralelas).
Titulos de PRs abertos nao conferidos (`gh` sem auth).

**So estatistica descritiva, nao regra nem aliquota.**
Contagens TP, TN, FP, FN (bigint >= 0):
RR = [TP/(TP+FN)]/[FP/(FP+TN)] = TP*(FP+TN)/(FP*(TP+FN)) >= 0,
distinto da razao de chances/DOR (spec 097). Riscos positivo e
negativo reduzidos e reciproco (null se RR=0) tambem expostos.
Fracao reduzida (den > 0), sem float, sem limiar hardcoded.
Indefinido se TP+FN=0, FP+TN=0 ou FP=0 (risco de referencia 0,
RR infinito ou 0/0): lanca `RangeError`, nunca disfarca.

## Contrato
- Entrada exata `{ truePositives, trueNegatives,
  falsePositives, falseNegatives, scaleDigits, rounding }`,
  sem chave extra/ausente/padrao; `scaleDigits` 0..18;
  contagens bigint >= 0 (teto 64 bits); denominadores acima
  > 0 obrigatorios; entrada nunca mutada.
- Saida auditavel: RR reduzido (den > 0), reciproco ou null,
  riscos reduzidos, numerador/denominador brutos, total, RR
  escalado com `isExactScaled`, classificacao
  zero/below-one/one/above-one e as contagens.
  Arredondamento obrigatorio sem padrao: truncate, floor,
  ceil, half-up (empate p/ cima), half-even (empate p/ par).
- Malformado lanca `TypeError`/`RangeError`.

## Fora de escopo
Endpoint, migration, UI, integracao; definicao oficial de
classe, janela e interpretacao sao fatias proprias (gate).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 populacao/janela/exclusoes;
V-03 escala/arredondamento oficiais; V-04 tetos no fluxo real;
V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1-G9 sinteticos (neutro, acima, abaixo, zero, escala,
assimetrico, arredondamento, identidade/reciproco,
malformados/indefinidos).
`npm run check`/`npm test` quando houver
`package-lock`/dependencias (AGENTS.md).
