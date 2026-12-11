# 095 — Kappa de Cohen exato (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/kappaExato.ts` + golden `tests/kappaExato.test.ts`,
branch própria sobre `b3d77c5`, sem empilhar specs 016–094
(branches paralelas). Títulos de PRs abertos não conferidos
(`gh` sem auth).

**Só estatística descritiva, não regra nem alíquota.**
Contagens TP, TN, FP, FN (bigint ≥ 0):
po=(TP+TN)/N, pe=[(TP+FP)(TP+FN)+(TN+FN)(TN+FP)]/N²,
κ=(po−pe)/(1−pe) ∈ [−1,1]: 1 perfeito, 0 acaso, <0 pior
que acaso. po/pe auditáveis, frações reduzidas, sem float,
sem limiar hardcoded (nenhuma faixa qualitativa tipo
"moderado/forte" embutida).

## Contrato
- Entrada exata `{ truePositives, trueNegatives,
  falsePositives, falseNegatives, scaleDigits, rounding }`,
  sem chave extra/ausente/padrão; `scaleDigits` 0..18;
  contagens bigint ≥ 0 (teto 64 bits); N > 0 e pe < 1
  (senão κ indefinido); entrada nunca mutada.
- Saída auditável: κ reduzido (den > 0), po e pe reduzidos,
  total, κ escalado com `isExactScaled`, classificação
  negative/chance/positive/perfect e as contagens.
  Arredondamento obrigatório sem padrão, com sinal
  (truncate, floor, ceil, half-up p/ +∞, half-even).
- Malformado lança `TypeError`/`RangeError`.

## Fora de escopo
Endpoint, migration, UI, integração; definição oficial de
classe positiva, janela e limiar são fatias próprias (gate).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 população/janela/exclusões;
V-03 escala/arredondamento oficiais; V-04 tetos no fluxo real;
V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1–G9 sintéticos (perfeito, acaso, positivo, negativo,
escala/troca FP-FN, assimétrico, arredondamento com sinal,
−1≤κ≤1 e identidade, malformados).
`npm run check`/`npm test` quando houver
`package-lock`/dependências (AGENTS.md).
