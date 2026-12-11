# 101 — Valor preditivo negativo (NPV) exato (modulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/npvExato.ts` + golden `tests/npvExato.test.ts`,
branch propria sobre `b3d77c5`, sem empilhar specs 016-100
(branches paralelas). Titulos de PRs abertos nao conferidos
(`gh` sem auth).

**So estatistica descritiva, nao regra nem aliquota.**
Contagens TP, TN, FP, FN (bigint >= 0):
NPV = TN/(TN+FN) em [0,1]: 1 quando FN=0 e TN>0,
0 quando TN=0 e FN>0, 1/2 quando TN=FN>0.
Complemento auditavel: FOR = FN/(TN+FN) = 1-NPV
(false omission rate). Fracao reduzida, sem float,
sem limiar hardcoded.
Se TN+FN=0 (nenhum negativo previsto), NPV e indefinida:
lanca `RangeError`, nunca retorna 0/1 disfarcado.

## Contrato
- Entrada exata `{ truePositives, trueNegatives,
  falsePositives, falseNegatives, scaleDigits, rounding }`,
  sem chave extra/ausente/padrao; `scaleDigits` 0..18;
  contagens bigint >= 0 (teto 64 bits); TN+FN>0 obrigatorio;
  entrada nunca mutada.
- Saida auditavel: NPV reduzida (den > 0), FOR reduzida,
  total de negativos previstos e geral, NPV escalada com
  `isExactScaled`, classificacao
  zero/below-half/half/above-half/one e as contagens.
  Arredondamento obrigatorio sem padrao
  (truncate, floor, ceil, half-up, half-even).
- Malformado lanca `TypeError`/`RangeError`.

## Fora de escopo
Endpoint, migration, UI, integracao; definicao oficial de
classe negativa, janela e interpretacao sao fatias
proprias (gate).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 populacao/janela/exclusoes;
V-03 escala/arredondamento oficiais; V-04 tetos no fluxo real;
V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1-G9 sinteticos (metade, acima, abaixo, um/zero,
escala, assimetrico, arredondamento,
identidade NPV+FOR=1 e NPV*(TN+FN)=TN,
malformados/indefinido).
`npm run check`/`npm test` quando houver
`package-lock`/dependencias (AGENTS.md).
