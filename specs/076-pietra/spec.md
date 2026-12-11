# 076 — Índice de Pietra exato (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/pietraIndex.ts` + golden
`tests/pietraIndex.test.ts`, branch própria sobre `b3d77c5`, sem
empilhar specs 016–075 (branches paralelas). Títulos de PRs abertos
não conferidos (`gh` sem auth).

**Só estatística descritiva, não regra nem alíquota.**
Índice de Pietra (Robin Hood / Schutz): fração da soma total que
precisaria mudar de mãos para igualdade perfeita,
P = Σ|xᵢ−μ| / (2·n·μ), μ média. P=0 igualdade; máximo (n−1)/n
quando um só detém tudo. Equivale à maior distância vertical entre
a curva de Lorenz (061) e a diagonal. Fração exata reduzida, sem
float, sem população/renda hardcoded.

## Contrato
- Entrada exata `{ valuesCents, scaleDigits, rounding }`, sem chave
  extra/ausente/padrão; `scaleDigits` 0..18; valores bigint ≥ 0,
  teto 256 bits cada; 1..1.000 valores; duplicados contam;
  entrada nunca mutada; soma > 0.
- Saída auditável: P reduzido (den > 0, 0 ≤ P ≤ (n−1)/n) e
  escalado com `isExactScaled`, classificação, máximo teórico
  reduzido, Σ|xᵢ−μ| e média reduzidas, soma, contagens
  abaixo/na/acima da média e de zeros.
  Arredondamento: truncate/floor→baixo (P ≥ 0), ceil→cima,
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
Golden G1–G9 sintéticos (igualdade, 1/4, 1/6, 1/3, máximo 2/3,
5/21, invariância a ordem/escala, arredondamentos, limites,
malformados). `npm run check`/`npm test` quando houver
`package-lock`/dependências (AGENTS.md).
