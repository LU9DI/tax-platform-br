# 075 — Índice de Bonferroni exato (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/bonferroniIndex.ts` + golden
`tests/bonferroniIndex.test.ts`, branch própria sobre `b3d77c5`, sem
empilhar specs 016–074 (branches paralelas). Títulos de PRs abertos
não conferidos (`gh` sem auth).

**Só estatística descritiva, não regra nem alíquota.**
Ordenados x₁≤…≤xₙ, médias parciais mᵢ=(x₁+…+xᵢ)/i e média μ:
B = 1 − (Σmᵢ)/(n·μ). B=0 igualdade; máximo (n−1)/n quando um só
detém tudo (mᵢ=0 p/ i<n). Pondera mais a base que Gini 055 /
Atkinson 074. Fração exata reduzida, sem float, sem
população/renda hardcoded.

## Contrato
- Entrada exata `{ valuesCents, scaleDigits, rounding }`, sem chave
  extra/ausente/padrão; `scaleDigits` 0..18; valores bigint ≥ 0,
  teto 256 bits cada; 1..1.000 valores; duplicados contam;
  entrada nunca mutada (ordenação em cópia); soma > 0.
- Saída auditável: B reduzido (den > 0, 0 ≤ B ≤ (n−1)/n) e
  escalado com `isExactScaled`, classificação, máximo teórico
  reduzido, Σmᵢ e média reduzidas, soma, contagem de zeros.
  Arredondamento: truncate/floor→baixo (B ≥ 0), ceil→cima,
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
Golden G1–G9 sintéticos (igualdade, 1/4, 1/3, 1/2, máximo 2/3,
13/42, invariância a ordem/escala, arredondamentos, limites,
malformados). `npm run check`/`npm test` quando houver
`package-lock`/dependências (AGENTS.md).
