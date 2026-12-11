# 078 — Razão P90/P10 exata (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/decileRatio.ts` + golden
`tests/decileRatio.test.ts`, branch própria sobre `b3d77c5`, sem
empilhar specs 016–077 (branches paralelas). Títulos de PRs abertos
não conferidos (`gh` sem auth).

**Só estatística descritiva, não regra nem alíquota.**
Percentil 90 dividido pelo percentil 10, interpolação linear
exata sobre posição `p*(n-1)` — definição declarada desta fatia,
não oficial (outras definições de percentil dão outros valores;
a escolha oficial é do gate). Razão ≥ 1; =1 decis iguais.
Fração exata reduzida, sem float, sem população/renda hardcoded.

## Contrato
- Entrada exata `{ valuesCents, scaleDigits, rounding }`, sem chave
  extra/ausente/padrão; `scaleDigits` 0..18; valores bigint ≥ 0,
  teto 256 bits cada; 10..1.000 valores; duplicados contam;
  entrada nunca mutada; P10 > 0 (senão razão indefinida/infinita).
- Saída auditável: razão reduzida (den > 0, ≥ 1) e escalada com
  `isExactScaled`, classificação, P10/P90 reduzidos em centavos,
  soma e zeros. Arredondamento: truncate/floor→baixo (razão ≥ 0),
  ceil→cima, half-up empate→cima, half-even empate par.
- Malformado lança `TypeError`/`RangeError`.

## Fora de escopo
Endpoint, migration, UI, integração; definição oficial de renda,
percentil, ponderação, janelas e população são fatias próprias (gate).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 população/janela/exclusões e
definição oficial de percentil; V-03 escala/arredondamento oficiais;
V-04 tetos no fluxo real; V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1–G9 sintéticos (igualdade, n=11 exato, interpolação
n=10, n=21, zero isolado, invariância a ordem/escala,
arredondamentos, razão ≥ 1, malformados). `npm run check`/`npm test`
quando houver `package-lock`/dependências (AGENTS.md).
