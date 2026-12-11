# 092 — Índice eta-quadrado de segregação exato (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/etaQuadrado.ts` + golden `tests/etaQuadrado.test.ts`,
branch própria sobre `b3d77c5`, sem empilhar specs 016–091
(branches paralelas). Títulos de PRs abertos não conferidos
(`gh` sem auth).

**Só estatística descritiva, não regra nem alíquota.**
Grupos i com contagens a_i (população A) e b_i (população B),
A=Σa_i > 0, B=Σb_i > 0, t_i=a_i+b_i, T=A+B, p=A/T, p_i=a_i/t_i:
eta² = [Σ_i t_i(p_i−p)²] / [T·p(1−p)]
     = Σ_i (a_i·B − A·b_i)² / (t_i·T·A·B), termo 0 quando t_i=0.
eta²∈[0,1]: 0 quando todo grupo é proporcional
(a_i·B=A·b_i), 1 na segregação completa (todo grupo homogêneo).
Fração reduzida, sem float, sem população/grupo hardcoded.

## Contrato
- Entrada exata `{ groups, scaleDigits, rounding }`, sem chave
  extra/ausente/padrão; `scaleDigits` 0..18; 1..1.000 grupos,
  cada um exatamente `{countA, countB}` com bigint ≥ 0
  (teto 64 bits); totais A > 0 e B > 0 (senão eta² indefinido);
  entrada nunca mutada.
- Saída auditável: eta² reduzido (den > 0) e escalado com
  `isExactScaled`, classificação zero/partial/complete,
  proporção global reduzida p=A/(A+B), A e B.
  Arredondamento obrigatório sem padrão
  (eta² ≥ 0: floor=truncate, ceil, half-up, half-even).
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
arredondamento, 0 ≤ eta² ≤ 1 com permutação, malformados).
`npm run check`/`npm test` quando houver
`package-lock`/dependências (AGENTS.md).
