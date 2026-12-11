# 082 — Índice de Lambert exato (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/lambert.ts` + golden `tests/lambert.test.ts`,
branch própria sobre `b3d77c5`, sem empilhar specs 016–081
(branches paralelas). Títulos de PRs abertos não conferidos
(`gh` sem auth).

**Só estatística descritiva, não regra nem alíquota.**
Lambert L = (G_pre − G_post) / G_pre: fração da desigualdade
inicial (Gini pré) removida pós. L = 1 igualação total, L = 0
neutro, L < 0 desigulizador. Distinto de Reynolds-Smolensky
(diferença absoluta, spec 070) e Musgrave-Thin (spec 071).
Fração reduzida, sem float, sem população/renda hardcoded.

## Contrato
- Entrada exata `{ preCents, postCents, scaleDigits, rounding }`,
  sem chave extra/ausente/padrão; `scaleDigits` 0..18; arrays do
  mesmo tamanho, 2..1.000 valores; valores bigint ≥ 0, teto
  256 bits cada; somas pré/pós > 0 e Gini pré > 0 (senão índice
  relativo indefinido); entrada nunca mutada.
- Saída auditável: L reduzido (den > 0, pode ser negativo) e
  escalado com `isExactScaled`, classificação
  equalizing/neutral/disequalizing, G_pre e G_post reduzidos,
  somas e contagem. Arredondamento com sinal: truncate→zero,
  floor→baixo, ceil→cima, half-up empate→cima (+∞), half-even
  empate par.
- Malformado lança `TypeError`/`RangeError`.

## Fora de escopo
Endpoint, migration, UI, integração; definição oficial de renda
pré/pós, ponderação, janelas e população são fatias próprias (gate).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 população/janela/exclusões;
V-03 escala/arredondamento oficiais; V-04 tetos no fluxo real;
V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1–G9 sintéticos (igualação total, neutro, desigulizador,
metade removida, invariância de escala e de ordem,
arredondamentos com sinal, varredura L=(G_pre−G_post)/G_pre e
L≤1, malformados). `npm run check`/`npm test` quando houver
`package-lock`/dependências (AGENTS.md).
