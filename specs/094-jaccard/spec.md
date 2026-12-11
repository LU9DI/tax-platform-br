# 094 — Índice de Jaccard exato (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/jaccardExato.ts` + golden `tests/jaccardExato.test.ts`,
branch própria sobre `b3d77c5`, sem empilhar specs 016–093
(branches paralelas). Títulos de PRs abertos não conferidos
(`gh` sem auth).

**Só estatística descritiva, não regra nem alíquota.**
Contagens de classificação TP, FP, FN (bigint ≥ 0):
J = TP/(TP+FP+FN) ∈ [0,1]: 0 quando TP=0, 1 quando
FP=FN=0 e TP>0. Distância de Jaccard 1−J = (FP+FN)/(TP+FP+FN)
auditável. Frações reduzidas, sem float, sem limiar hardcoded.

## Contrato
- Entrada exata `{ truePositives, falsePositives,
  falseNegatives, scaleDigits, rounding }`, sem chave
  extra/ausente/padrão; `scaleDigits` 0..18; contagens
  bigint ≥ 0 (teto 64 bits); TP+FP+FN > 0 (senão J
  indefinido); entrada nunca mutada.
- Saída auditável: J e distância reduzidos (den > 0), união,
  J escalado com `isExactScaled`, classificação
  zero/partial/perfect e as contagens. Arredondamento
  obrigatório sem padrão (J ≥ 0: floor=truncate, ceil,
  half-up, half-even).
- Malformado lança `TypeError`/`RangeError`.

## Fora de escopo
Endpoint, migration, UI, integração; definição oficial de
classe positiva, janela e limiar são fatias próprias (gate).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 população/janela/exclusões;
V-03 escala/arredondamento oficiais; V-04 tetos no fluxo real;
V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1–G9 sintéticos (perfeito, zero, simétrico,
assimétrico, escala, troca FP/FN, arredondamento,
J+distância=1 e 0 ≤ J ≤ 1, malformados).
`npm run check`/`npm test` quando houver
`package-lock`/dependências (AGENTS.md).
