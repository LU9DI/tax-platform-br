# 100 — Valor preditivo positivo (PPV/precisao) exato (modulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/ppvExato.ts` + golden `tests/ppvExato.test.ts`,
branch propria sobre `b3d77c5`, sem empilhar specs 016-099
(branches paralelas). Titulos de PRs abertos nao conferidos
(`gh` sem auth).

**So estatistica descritiva, nao regra nem aliquota.**
Contagens TP, TN, FP, FN (bigint >= 0):
PPV = TP/(TP+FP) em [0,1]: 1 quando FP=0 e TP>0,
0 quando TP=0 e FP>0, 1/2 quando TP=FP>0.
Complemento auditavel: FDR = FP/(TP+FP) = 1-PPV.
Fracao reduzida, sem float, sem limiar hardcoded.
Se TP+FP=0 (nenhum positivo previsto), PPV e indefinida:
lanca `RangeError`, nunca retorna 0/1 disfarcado.

## Contrato
- Entrada exata `{ truePositives, trueNegatives,
  falsePositives, falseNegatives, scaleDigits, rounding }`,
  sem chave extra/ausente/padrao; `scaleDigits` 0..18;
  contagens bigint >= 0 (teto 64 bits); TP+FP>0 obrigatorio;
  entrada nunca mutada.
- Saida auditavel: PPV reduzida (den > 0), FDR reduzida,
  total de positivos previstos e geral, PPV escalada com
  `isExactScaled`, classificacao
  zero/below-half/half/above-half/one e as contagens.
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
Golden G1-G9 sinteticos (metade, acima, abaixo, um/zero,
escala, assimetrico, arredondamento,
identidade PPV+FDR=1 e PPV*(TP+FP)=TP,
malformados/indefinido).
`npm run check`/`npm test` quando houver
`package-lock`/dependencias (AGENTS.md).
