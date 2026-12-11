# 081 — Índice de Kakwani exato (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/kakwani.ts` + golden `tests/kakwani.test.ts`,
branch própria sobre `b3d77c5`, sem empilhar specs 016–080
(branches paralelas). Títulos de PRs abertos não conferidos
(`gh` sem auth).

**Só estatística descritiva, não regra nem alíquota.**
Kakwani K = C − G, onde C é o coeficiente de concentração do
tributo ordenado pela renda crescente e G é o Gini da renda.
K > 0 progressivo, K = 0 proporcional, K < 0 regressivo.
Empates de renda usam posto médio do grupo (resultado não
depende da ordem dentro do empate). Fração reduzida, sem float,
sem população/renda/tributo hardcoded.

## Contrato
- Entrada exata `{ incomesCents, taxesCents, scaleDigits, rounding }`,
  sem chave extra/ausente/padrão; `scaleDigits` 0..18; arrays do
  mesmo tamanho, 2..1.000 pares; valores bigint ≥ 0, teto 256 bits
  cada; somas de renda e de tributo > 0; entrada nunca mutada.
- Saída auditável: K reduzido (den > 0, pode ser negativo) e
  escalado com `isExactScaled`, classificação
  progressive/proportional/regressive, C e G reduzidos, somas e
  contagem. Arredondamento com sinal: truncate→zero, floor→baixo,
  ceil→cima, half-up empate→cima (+∞), half-even empate par.
- Malformado lança `TypeError`/`RangeError`.

## Fora de escopo
Endpoint, migration, UI, integração; definição oficial de renda,
tributo, ponderação, janelas e população são fatias próprias (gate).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 população/janela/exclusões;
V-03 escala/arredondamento oficiais; V-04 tetos no fluxo real;
V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1–G9 sintéticos (proporcional, progressivo, regressivo,
proporcional com zero, 1/4, empate de renda invariante,
arredondamentos com sinal, varredura K=C−G e limites,
malformados). `npm run check`/`npm test` quando houver
`package-lock`/dependências (AGENTS.md).
