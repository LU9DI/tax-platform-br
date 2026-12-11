# 070 — Reynolds–Smolensky exato (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/reynoldsSmolensky.ts` + golden
`tests/reynoldsSmolensky.test.ts`, branch própria sobre `b3d77c5`,
sem empilhar specs 016–069 (branches paralelas). Títulos de PRs
abertos não conferidos (`gh` sem auth).

**Só estatística descritiva, não regra nem alíquota.**
RS = G_pre − C_pos (Gini pré menos concentração da renda
pós-tributo ordenada pela renda pré); RE = G_pre − G_pos (efeito
redistributivo efetivo); reranking R = G_pos − C_pos, com
RE = RS − R exato. RS > 0 equalizante, = 0 neutro, < 0
desequalizante (sinal exato). Empates da chave de ordenação usam
posto médio do grupo. Tributo por entry ≤ renda (renda pós ≥ 0
nesta fatia); somas pré e pós > 0. Frações exatas reduzidas, sem
float. Nenhuma população/tributo/janela hardcoded.

## Contrato
- Entrada exata `{ entries, scaleDigits, rounding }`, sem chave
  extra/ausente/padrão; `scaleDigits` 0..18; cada entry exatamente
  `{ incomeCents, taxCents }` bigint não-negativos, teto 256 bits,
  `taxCents ≤ incomeCents`.
- 1..1.000 entries; duplicados contam; entrada nunca mutada.
- Saída auditável: RS reduzido (denominador > 0) e escalado com
  `isExactScaled`, RE, R, G_pre, C_pos, G_pos reduzidos,
  classificação, somas pré/tributo/pós, entries ordenadas por
  renda, contagem. Arredondamento com sinal: truncate→zero,
  floor→−∞, ceil→+∞, half-up empate→+∞, half-even empate par.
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
Golden G1–G9 sintéticos (inclui reranking G4, posto médio em
empate G5 e identidade RE = RS − R em G8).
`npm run check`/`npm test` quando houver `package-lock`/dependências
(AGENTS.md).
