# 093 — F1 exato (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/f1Exato.ts` + golden `tests/f1Exato.test.ts`,
branch própria sobre `b3d77c5`, sem empilhar specs 016–092
(branches paralelas). Títulos de PRs abertos não conferidos
(`gh` sem auth).

**Só estatística descritiva, não regra nem alíquota.**
Contagens de classificação TP, FP, FN (bigint ≥ 0):
precisão P = TP/(TP+FP), recall R = TP/(TP+FN),
F1 = 2TP/(2TP+FP+FN) ∈ [0,1]: 0 quando TP=0, 1 quando
FP=FN=0. Frações reduzidas, sem float, sem limiar hardcoded.

## Contrato
- Entrada exata `{ truePositives, falsePositives,
  falseNegatives, scaleDigits, rounding }`, sem chave
  extra/ausente/padrão; `scaleDigits` 0..18; contagens
  bigint ≥ 0 (teto 64 bits); TP+FP > 0 e TP+FN > 0
  (senão P ou R indefinidos); entrada nunca mutada.
- Saída auditável: F1, P e R reduzidos (den > 0), F1
  escalado com `isExactScaled`, classificação
  zero/partial/perfect e as contagens. Arredondamento
  obrigatório sem padrão (F1 ≥ 0: floor=truncate, ceil,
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
0 ≤ F1 ≤ 1 com P/R, malformados).
`npm run check`/`npm test` quando houver
`package-lock`/dependências (AGENTS.md).
