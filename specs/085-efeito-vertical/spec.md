# 085 — Efeito vertical (AJL) exato (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/efeitoVertical.ts` + golden `tests/efeitoVertical.test.ts`,
branch própria sobre `b3d77c5`, sem empilhar specs 016–084
(branches paralelas). Títulos de PRs abertos não conferidos
(`gh` sem auth).

**Só estatística descritiva, não regra nem alíquota.**
V = G_pre − C_post: G_pre é o Gini da renda pré ordenada por si
mesma; C_post é a concentração da renda pós ordenada pela renda
pré (empate de pré: pós asc, determinístico). Com R = G_post −
C_post (spec 084) e RS = G_pre − G_post (spec 070), vale
RS = V − R. V > 0 equalizador, V < 0 desequalizador. Fração
reduzida, sem float, sem população/renda hardcoded.

## Contrato
- Entrada exata `{ preCents, postCents, scaleDigits, rounding }`,
  sem chave extra/ausente/padrão; `scaleDigits` 0..18; arrays do
  mesmo tamanho, 2..1.000 valores; valores bigint ≥ 0, teto
  256 bits cada; somas pré/pós > 0; entrada nunca mutada.
- Saída auditável: V reduzido (den > 0) e escalado com
  `isExactScaled`, classificação negative/zero/positive, G_pre,
  C_post, G_post, R e RS reduzidos, somas e contagem.
  Arredondamento com sinal: floor/ceil matemáticos, truncate em
  direção a zero, half-up para longe de zero no empate,
  half-even simétrico; obrigatório sem padrão.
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
Golden G1–G9 sintéticos (proporcional, equalizador,
desequalizador, reversão, parcial, pós igual, arredondamento
com sinal, identidade RS=V−R e permutação, malformados).
`npm run check`/`npm test` quando houver `package-lock`/
dependências (AGENTS.md).
