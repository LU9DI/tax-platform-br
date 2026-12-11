# 064 — Desvio absoluto médio em torno da média exato (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/meanDeviation.ts` + golden
`tests/meanDeviation.test.ts`, branch própria sobre `b3d77c5`,
sem empilhar specs 016–063 (branches paralelas).
Títulos de PRs abertos não conferidos (`gh` sem auth, como 024–063).

**Só estatística descritiva, não regra.** D = (1/n)·Σ|xi − média|,
em centavos, racional exato reduzido, sem float. Difere de MAD
(044, desvio em torno da mediana), diferença pareada (063,
distância entre registros) e desvio-padrão (045, quadrático):
aqui é a distância absoluta média de cada registro à média da
série. Série pode ter sinais (saldos). n=1 ⇒ D=0.
População, janela, escala e arredondamento oficiais: gate.

## Contrato
- Entrada exata `{ valuesCents, scaleDigits, rounding }`, sem chave
  extra/ausente/padrão; `scaleDigits` 0..18.
- Série de 1..1.000 `bigint` (sinais permitidos), teto 256 bits em
  módulo; duplicados contam; entrada nunca mutada. Cálculo exato
  sem média fracionária intermediária: com S = Σ|n·xi − soma|,
  D = S/n².
- Saída auditável: D reduzido, escalado com `isExactScaled`, S,
  média reduzida, soma, ordenados, min/max/amplitude.
  Arredondamento: truncate/floor→baixo, ceil→cima, half-up empate
  p/ cima, half-even empate par (D ≥ 0 sempre).
- Malformado lança `TypeError`/`RangeError`. Nada corrigido/saturado.

## Fora de escopo
Endpoint, migration, UI, integração; ponderação, janelas e população
oficiais são fatias próprias (gate).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 população/janela/exclusões;
V-03 escala/arredondamento oficiais; V-04 tetos no fluxo real;
V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1–G9 sintéticos (inclui conferência direta Σ|xi−média|
racional em G7).
`npm run check`/`npm test` quando houver `package-lock`/dependências
(AGENTS.md).
