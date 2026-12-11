# 040 — Mecânica pura de média aparada exata (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded: `src/domain/trimmedMean.ts`
+ golden `tests/trimmedMean.test.ts`, branch própria sobre `b3d77c5`,
sem empilhar specs 016–039 (branches paralelas). Sem módulo prévio na
base. Títulos de PRs abertos não conferidos (`gh` sem auth, como
024–039) — conferência pendente antes de qualquer PR.

**Só estatística descritiva, não regra.** Nenhum valor legal hardcoded.
Amostra, janela, quantos aparar e arredondamento oficiais: gate abaixo.

## Contrato
- Entrada exata `{ valuesCents, trimEachSideCount, rounding }`, sem
  chave extra/ausente/padrão. Apara é **contagem por lado** explícita
  (não % — evita ambiguidade de arredondamento da própria apara).
- `valuesCents`: 1..1.000 `bigint` com sinal, teto 256 bits; duplicados
  e zeros contam; entrada nunca mutada. `trimEachSideCount` inteiro
  ≥0 deixando ≥1 valor mantido, senão `RangeError`.
- Saída auditável: média arredondada, fração exata reduzida,
  soma/mantidos/aparados (baixo/alto) ordenados, contagens.
  Arredondamento com sinal: truncate→zero, ceil→+∞, floor→−∞,
  half-up empate longe de zero, half-even empate par.
- Malformado lança `TypeError`/`RangeError`; nada corrigido/saturado.

## Fora de escopo
Endpoint, migration, UI, integração; apara por %/quantil/winsorização
(fatia própria se uso real exigir).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 amostra/janela/exclusões;
V-03 apara e arredondamento oficiais; V-04 tetos no fluxo real;
V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1–G9 sintéticos. `npm run check`/`npm test` quando houver
`package-lock`/dependências (AGENTS.md).
