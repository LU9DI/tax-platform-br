# 090 — Índice de isolamento exato (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/isolamento.ts` + golden
`tests/isolamento.test.ts`, branch própria sobre `b3d77c5`, sem
empilhar specs 016–089 (branches paralelas). Títulos de PRs
abertos não conferidos (`gh` sem auth).

**Só estatística descritiva, não regra nem alíquota.**
Grupos i com contagens a_i (população A) e b_i (população B),
A=Σa_i > 0, B=Σb_i ≥ 0:
I = Σ_i (a_i/A)·(a_i/(a_i+b_i)), termo 0 quando a_i=0.
I∈(0,1] e I ≥ A/(A+B) (baseline proporcional, igualdade quando
todo grupo com a_i>0 tem a mesma fração de A); I=1 = nenhum
grupo com A contém B. Fração reduzida, sem float, sem
população/grupo hardcoded.

## Contrato
- Entrada exata `{ groups, scaleDigits, rounding }`, sem chave
  extra/ausente/padrão; `scaleDigits` 0..18; 1..1.000 grupos,
  cada um exatamente `{countA, countB}` com bigint ≥ 0
  (teto 64 bits); total A > 0 (B pode ser 0); entrada nunca mutada.
- Saída auditável: I reduzido (den > 0) e escalado com
  `isExactScaled`, classificação
  proportional/above-proportional/complete, baseline reduzido
  A/(A+B), A e B. Arredondamento obrigatório sem padrão
  (I > 0: floor=truncate, ceil, half-up, half-even).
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
Golden G1–G9 sintéticos (proporcional, isolamento completo
inclusive B=0, simétrico, assimétrico, escala, divisão de
grupo, arredondamento, baseline ≤ I ≤ 1 com permutação,
malformados). `npm run check`/`npm test` quando houver
`package-lock`/dependências (AGENTS.md).
