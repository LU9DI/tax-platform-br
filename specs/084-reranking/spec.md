# 084 — Reranking (reordenamento) exato (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/reranking.ts` + golden `tests/reranking.test.ts`,
branch própria sobre `b3d77c5`, sem empilhar specs 016–083
(branches paralelas). Títulos de PRs abertos não conferidos
(`gh` sem auth).

**Só estatística descritiva, não regra nem alíquota.**
R = G_post − C_post: G_post é o Gini da renda pós ordenada por si
mesma; C_post é a concentração da renda pós ordenada pela renda
pré (empate de pré: pós asc, determinístico). R = 0 sem
reordenamento; R > 0 quando a ordem pós difere da pré (componente
de reranking da decomposição AJL). R ≥ 0 sempre. Fração reduzida,
sem float, sem população/renda hardcoded.

## Contrato
- Entrada exata `{ preCents, postCents, scaleDigits, rounding }`,
  sem chave extra/ausente/padrão; `scaleDigits` 0..18; arrays do
  mesmo tamanho, 2..1.000 valores; valores bigint ≥ 0, teto
  256 bits cada; somas pré/pós > 0; entrada nunca mutada.
- Saída auditável: R reduzido (den > 0, num ≥ 0) e escalado com
  `isExactScaled`, classificação zero/positive, G_post e C_post
  reduzidos, somas e contagem. Arredondamento truncate/floor/
  ceil/half-up/half-even, obrigatório sem padrão.
- Malformado lança `TypeError`/`RangeError`.

## Fora de escopo
Endpoint, migration, UI, integração; definição oficial de renda
pré/pós, ponderação, tratamento de empates oficial, janelas e
população são fatias próprias (gate).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 população/janela/exclusões;
V-03 escala/arredondamento oficiais; V-04 tetos no fluxo real;
V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1–G9 sintéticos (sem reordenamento, reversão total, pós
igual, parcial, permutação de pares, empate determinístico,
arredondamentos, varredura R=G−C e R≥0, malformados).
`npm run check`/`npm test` quando houver `package-lock`/
dependências (AGENTS.md).
