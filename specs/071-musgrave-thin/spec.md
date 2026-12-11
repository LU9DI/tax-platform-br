# 071 — Musgrave–Thin exato (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/musgraveThin.ts` + golden
`tests/musgraveThin.test.ts`, branch própria sobre `b3d77c5`,
sem empilhar specs 016–070 (branches paralelas). Títulos de PRs
abertos não conferidos (`gh` sem auth).

**Só estatística descritiva, não regra nem alíquota.**
MT = (1 − G_pos)/(1 − G_pre), Gini da renda pós/pré-tributo.
MT > 1 equalizante, = 1 neutro, < 1 desequalizante (sinal exato
de MT − 1, também retornado). Com n finito G ≤ (n−1)/n < 1, logo
1 − G_pre > 0 sempre. Empates usam posto médio. Tributo por
entry ≤ renda (renda pós ≥ 0 nesta fatia); somas pré e pós > 0.
Frações exatas reduzidas, sem float. Nenhuma
população/tributo/janela hardcoded.

## Contrato
- Entrada exata `{ entries, scaleDigits, rounding }`, sem chave
  extra/ausente/padrão; `scaleDigits` 0..18; cada entry exatamente
  `{ incomeCents, taxCents }` bigint não-negativos, teto 256 bits,
  `taxCents ≤ incomeCents`.
- 1..1.000 entries; duplicados contam; entrada nunca mutada.
- Saída auditável: MT reduzido (ambos > 0) e escalado com
  `isExactScaled`, MT − 1, G_pre e G_pos reduzidos, classificação,
  somas pré/tributo/pós, entries ordenadas por renda, contagem.
  Arredondamento: truncate→zero, floor→−∞, ceil→+∞, half-up
  empate→+∞, half-even empate par.
- Malformado lança `TypeError`/`RangeError`. Nada corrigido/saturado.

## Fora de escopo
Endpoint, migration, UI, integração; definição oficial de
renda/tributo, ponderação, benefícios/transferências (renda pós
> pré), janelas e população são fatias próprias (gate).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 população/janela/exclusões;
V-03 escala/arredondamento oficiais; V-04 tetos no fluxo real;
V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1–G9 sintéticos (inclui reranking G4/G5 — em G5 o RS da
spec 070 seria 0 mas MT = 44/45 — e identidade
MT = (1−G_pos)/(1−G_pre) em G8).
`npm run check`/`npm test` quando houver `package-lock`/dependências
(AGENTS.md).
