# 072 — Índice de Suits exato (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/suitsIndex.ts` + golden `tests/suitsIndex.test.ts`,
branch própria sobre `b3d77c5`, sem empilhar specs 016–071
(branches paralelas). Títulos de PRs abertos não conferidos
(`gh` sem auth).

**Só estatística descritiva, não regra nem alíquota.**
Ordena por renda e agrupa empates de renda (invariante à ordem de
entrada); curva de concentração do tributo contra a participação
acumulada na renda. S = 1 − Σ(Y_i+Y_{i−1})·largura_i/(T·I), com
Y_i tributo acumulado do grupo, largura = k·renda do grupo,
T/I somas de tributo/renda. S > 0 progressivo, = 0 proporcional,
< 0 regressivo (sinal exato). Tributo pode exceder a renda da
entry (Suits não exige renda pós ≥ 0, diferente da 071). Fração
exata reduzida, sem float. Nenhuma população/tributo hardcoded.

## Contrato
- Entrada exata `{ entries, scaleDigits, rounding }`, sem chave
  extra/ausente/padrão; `scaleDigits` 0..18; cada entry exatamente
  `{ incomeCents, taxCents }` bigint não-negativos, teto 256 bits.
- 1..1.000 entries; duplicados contam; entrada nunca mutada;
  somas de renda e de tributo > 0.
- Saída auditável: S reduzido (den > 0) e escalado com
  `isExactScaled`, classificação, somas, grupos por renda com
  contagem. Arredondamento: truncate→zero, floor→−∞, ceil→+∞,
  half-up empate→+∞, half-even empate par.
- Malformado lança `TypeError`/`RangeError`. Nada corrigido/saturado.

## Fora de escopo
Endpoint, migration, UI, integração; definição oficial de
renda/tributo, ponderação, benefícios/transferências, janelas e
população são fatias próprias (gate).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 população/janela/exclusões;
V-03 escala/arredondamento oficiais; V-04 tetos no fluxo real;
V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1–G9 sintéticos (proporcional, progressivo, lump sum,
extremos ±, empate de renda invariante, tributo > renda,
arredondamentos, limites −1 < S < 1, malformados).
`npm run check`/`npm test` quando houver `package-lock`/dependências
(AGENTS.md).
