# 086 — Redistribuição relativa exata (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/redistribuicaoRelativa.ts` + golden
`tests/redistribuicaoRelativa.test.ts`, branch própria sobre
`b3d77c5`, sem empilhar specs 016–085 (branches paralelas).
Títulos de PRs abertos não conferidos (`gh` sem auth).

**Só estatística descritiva, não regra nem alíquota.**
RR = (G_pre − G_post) / G_pre = RS / G_pre, com RS de
Reynolds–Smolensky (spec 070). RR = 1: desigualdade pré
eliminada; RR = 0: Gini inalterado; RR < 0: Gini pós maior.
Exige G_pre > 0 (pré igualitário é erro, não zero disfarçado).
Fração reduzida, sem float, sem população/renda hardcoded.

## Contrato
- Entrada exata `{ preCents, postCents, scaleDigits, rounding }`,
  sem chave extra/ausente/padrão; `scaleDigits` 0..18; arrays do
  mesmo tamanho, 2..1.000 valores; valores bigint ≥ 0, teto
  256 bits cada; somas pré/pós > 0; G_pre > 0; entrada nunca mutada.
- Saída auditável: RR reduzido (den > 0) e escalado com
  `isExactScaled`, classificação negative/zero/positive, G_pre,
  G_post e RS reduzidos, somas e contagem. Arredondamento com
  sinal: floor/ceil matemáticos, truncate em direção a zero,
  half-up para longe de zero no empate, half-even simétrico;
  obrigatório sem padrão.
- Malformado lança `TypeError`/`RangeError`.

## Fora de escopo
Endpoint, migration, UI, integração; definição oficial de renda
pré/pós, ponderação, janelas e população são fatias próprias (gate).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 população/janela/exclusões;
V-03 escala/arredondamento oficiais; V-04 tetos no fluxo real;
V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1–G9 sintéticos (proporcional, equalizador,
desequalizador, pós igual, reversão, parcial, arredondamento
com sinal, identidade RR·G_pre=RS e permutação, malformados).
`npm run check`/`npm test` quando houver `package-lock`/
dependências (AGENTS.md).
