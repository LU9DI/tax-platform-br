# 089 — Índice de dissimilaridade de Duncan exato (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/dissimilaridade.ts` + golden
`tests/dissimilaridade.test.ts`, branch própria sobre `b3d77c5`,
sem empilhar specs 016–088 (branches paralelas). Títulos de PRs
abertos não conferidos (`gh` sem auth).

**Só estatística descritiva, não regra nem alíquota.**
Grupos i com contagens a_i (população A) e b_i (população B),
A=Σa_i, B=Σb_i, ambos > 0:
D = ½·Σ_i |a_i/A − b_i/B| = T/(2·A·B), T=Σ_i |a_i·B − b_i·A|.
D∈[0,1]: 0 = distribuições proporcionais grupo a grupo;
1 = segregação completa (nenhum grupo mistura A e B).
Fração reduzida, sem float, sem população/grupo hardcoded.

## Contrato
- Entrada exata `{ groups, scaleDigits, rounding }`, sem chave
  extra/ausente/padrão; `scaleDigits` 0..18; 1..1.000 grupos,
  cada um exatamente `{countA, countB}` com bigint ≥ 0
  (teto 64 bits); totais A e B > 0; entrada nunca mutada.
- Saída auditável: D reduzido (den > 0) e escalado com
  `isExactScaled`, classificação zero/partial/complete, T não
  reduzido, A e B. Arredondamento obrigatório sem padrão
  (D ≥ 0: floor=truncate, ceil, half-up, half-even).
- Malformado lança `TypeError`/`RangeError`.

## Fora de escopo
Endpoint, migration, UI, integração; definição oficial de
grupos/populações, ponderação e janelas são fatias próprias
(gate).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 população/janela/exclusões;
V-03 escala/arredondamento oficiais; V-04 tetos no fluxo real;
V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1–G9 sintéticos (proporcional, segregação completa,
simétrico, assimétrico, escala, divisão de grupo,
arredondamento, identidade D·2AB=T com permutação e troca A/B,
malformados). `npm run check`/`npm test` quando houver
`package-lock`/dependências (AGENTS.md).
