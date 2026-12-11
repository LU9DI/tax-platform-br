# 067 — Índice Sen-Shorrocks-Thon (SST) exato (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/senShorrocksThonIndex.ts` + golden
`tests/senShorrocksThonIndex.test.ts`, branch própria sobre
`b3d77c5`, sem empilhar specs 016–066 (branches paralelas).
Títulos de PRs abertos não conferidos (`gh` sem auth).

**Só estatística descritiva, não regra.** SST =
[Σ_{i=1..q} (2n−2i+1)(z−x_i)] / (n²·z), x ordenado crescente na
população inteira (posto i global), q = abaixo da linha z
explícita do chamador — nenhuma linha/população/janela
hardcoded. xi = z não conta como abaixo. Valores não-negativos
(renda em centavos); negativo é erro, não corrigido. Racional
exato reduzido, sem float. q = 0 ⇒ SST = 0; todos em zero ⇒ 1.

## Contrato
- Entrada exata `{ valuesCents, povertyLineCents, scaleDigits,
  rounding }`, sem chave extra/ausente/padrão; `scaleDigits` 0..18.
- Série de 1..1.000 `bigint` não-negativos, teto 256 bits;
  `povertyLineCents` bigint > 0, mesmo teto; duplicados contam;
  entrada nunca mutada.
- Saída auditável: SST reduzido, escalado com `isExactScaled`,
  H/I reduzidos (I `null` se q = 0), contagens, soma dos abaixo,
  soma dos hiatos, soma ponderada dos hiatos, soma, ordenados,
  min/max. Arredondamento: truncate/floor→baixo, ceil→cima,
  half-up empate p/ cima, half-even empate par (SST ≥ 0).
- Malformado lança `TypeError`/`RangeError`. Nada corrigido/saturado.

## Fora de escopo
Endpoint, migration, UI, integração; linha oficial, ponderação,
janelas e população oficiais são fatias próprias (gate).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 população/janela/exclusões;
V-03 escala/arredondamento oficiais; V-04 tetos no fluxo real;
V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1–G9 sintéticos (inclui conferência direta em G7 e
sensibilidade ao posto em G9).
`npm run check`/`npm test` quando houver `package-lock`/dependências
(AGENTS.md).
