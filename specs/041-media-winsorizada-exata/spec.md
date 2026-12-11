# 041 — Mecânica pura de média winsorizada exata (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded: `src/domain/winsorizedMean.ts`
+ golden `tests/winsorizedMean.test.ts`, branch própria sobre `b3d77c5`,
sem empilhar specs 016–040 (branches paralelas). Sem módulo prévio na
base; winsorização era fora de escopo explícito da 040. Títulos de PRs
abertos não conferidos (`gh` sem auth, como 024–040) — conferência
pendente antes de qualquer PR.

**Só estatística descritiva, não regra.** Nenhum valor legal hardcoded.
Amostra, janela, quantos winsorizar e arredondamento oficiais: gate abaixo.

## Contrato
- Entrada exata `{ valuesCents, winsorizeEachSideCount, rounding }`, sem
  chave extra/ausente/padrão. Winsorização é **contagem por lado**
  explícita (não %/quantil — evita ambiguidade de arredondamento).
- `valuesCents`: 1..1.000 `bigint` com sinal, teto 256 bits; duplicados
  e zeros contam; entrada nunca mutada.
  `winsorizeEachSideCount` inteiro ≥0 com `2*t < n` (limites baixo/alto
  distintos e ordenados), senão `RangeError`.
- Mecânica: ordena; os `t` menores viram `sorted[t]`, os `t` maiores
  viram `sorted[n-t-1]`; média exata BigInt de todos os `n` valores
  winsorizados (diferente da aparada 040, que descarta).
- Saída auditável: média arredondada, fração exata reduzida, soma,
  valores winsorizados ordenados, limites baixo/alto, contagens.
  Arredondamento com sinal: truncate→zero, ceil→+∞, floor→−∞,
  half-up empate longe de zero, half-even empate par.
- Malformado lança `TypeError`/`RangeError`; nada corrigido/saturado.

## Fora de escopo
Endpoint, migration, UI, integração; winsorização por %/quantil
(fatia própria se uso real exigir).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 amostra/janela/exclusões;
V-03 winsorização e arredondamento oficiais; V-04 tetos no fluxo real;
V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1–G9 sintéticos. `npm run check`/`npm test` quando houver
`package-lock`/dependências (AGENTS.md).
