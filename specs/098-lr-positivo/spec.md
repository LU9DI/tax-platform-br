# 098 — Razao de verossimilhanca positiva (LR+) exata (modulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/lrPositivoExato.ts` + golden
`tests/lrPositivoExato.test.ts`, branch propria sobre
`b3d77c5`, sem empilhar specs 016-097 (branches paralelas).
Titulos de PRs abertos nao conferidos (`gh` sem auth).

**So estatistica descritiva, nao regra nem aliquota.**
Contagens TP, TN, FP, FN (bigint >= 0):
LR+ = sensibilidade/(1-especificidade)
    = [TP/(TP+FN)] / [FP/(TN+FP)]
    = TP*(TN+FP) / (FP*(TP+FN)) >= 0: 1 sem discriminacao,
>1 resultado positivo mais provavel em positivos reais,
<1 invertida, 0 quando TP=0 (com denominador > 0).
Fracao reduzida, sem float, sem limiar hardcoded.
Se FP=0 ou TP+FN=0, LR+ e infinita/indefinida:
lanca `RangeError`, nunca retorna infinito disfarcado.

## Contrato
- Entrada exata `{ truePositives, trueNegatives,
  falsePositives, falseNegatives, scaleDigits, rounding }`,
  sem chave extra/ausente/padrao; `scaleDigits` 0..18;
  contagens bigint >= 0 (teto 64 bits); FP>0 e TP+FN>0
  obrigatorios; entrada nunca mutada.
- Saida auditavel: LR+ reduzida (den > 0), sensibilidade e
  taxa de falsos positivos reduzidas, produtos brutos,
  totais por classe e geral, LR+ escalada com
  `isExactScaled`, classificacao
  zero/below-one/one/above-one e as contagens.
  Arredondamento obrigatorio sem padrao
  (truncate, floor, ceil, half-up, half-even).
- Malformado lanca `TypeError`/`RangeError`.

## Fora de escopo
Endpoint, migration, UI, integracao; definicao oficial de
classe positiva, janela e interpretacao sao fatias
proprias (gate).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 populacao/janela/exclusoes;
V-03 escala/arredondamento oficiais; V-04 tetos no fluxo real;
V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1-G9 sinteticos (um, acima, abaixo, zero,
escala, assimetrico, arredondamento,
identidade LR+*FP*(TP+FN)=TP*(TN+FP),
malformados/infinito).
`npm run check`/`npm test` quando houver
`package-lock`/dependencias (AGENTS.md).
