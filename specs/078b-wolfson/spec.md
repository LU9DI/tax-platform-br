# 078b — Índice de Wolfson exato (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/wolfsonIndex.ts` + golden
`tests/wolfsonIndex.test.ts`, branch própria sobre `b3d77c5`, sem
empilhar specs 016–077 (branches paralelas). Títulos de PRs abertos
não conferidos (`gh` sem auth).

**Só estatística descritiva, não regra nem alíquota.**
Polarização bipolar de Wolfson:
W = (2μ/m)·[1 − 2L(0,5) − G], com μ média, m mediana,
L(0,5) ordenada de Lorenz na metade inferior (divisão
fracionária exata da observação central quando n é ímpar) e
G Gini exato. W ∈ [0,1]; =0 igualdade, =1 polarização extrema
(metade com zero, metade igual). Fração exata reduzida, sem
float, sem população/renda hardcoded.

## Contrato
- Entrada exata `{ valuesCents, scaleDigits, rounding }`, sem chave
  extra/ausente/padrão; `scaleDigits` 0..18; valores bigint ≥ 0,
  teto 256 bits cada; 2..1.000 valores; duplicados contam;
  entrada nunca mutada; soma > 0 e mediana > 0 (senão W
  indefinido).
- Saída auditável: W reduzido (den > 0, 0 ≤ W ≤ 1) e escalado com
  `isExactScaled`, classificação, média/mediana/L(0,5)/Gini
  reduzidos, soma da metade inferior ×2, soma e zeros.
  Arredondamento: truncate/floor→baixo (W ≥ 0), ceil→cima,
  half-up empate→cima, half-even empate par.
- Malformado lança `TypeError`/`RangeError`.

## Fora de escopo
Endpoint, migration, UI, integração; definição oficial de renda,
ponderação, janelas e população são fatias próprias (gate).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 população/janela/exclusões;
V-03 escala/arredondamento oficiais; V-04 tetos no fluxo real;
V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1–G9 sintéticos (igualdade, extremo W=1, [100..500],
n par, zeros, invariância a ordem/escala, arredondamentos,
varredura 0≤W≤1, malformados). `npm run check`/`npm test`
quando houver `package-lock`/dependências (AGENTS.md).
