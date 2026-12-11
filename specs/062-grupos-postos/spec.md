# 062 — Participações exatas por grupos de postos (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/rankGroupShares.ts` + golden
`tests/rankGroupShares.test.ts`, branch própria sobre `b3d77c5`,
sem empilhar specs 016–061 (branches paralelas).
Títulos de PRs abertos não conferidos (`gh` sem auth, como 024–061).

**Só estatística descritiva, não regra.** Nenhum limiar/grupo
hardcoded (nada de quintil/decil implícito). Série não-negativa
com soma >0, ordenada crescente e partida em grupos contíguos de
postos cujos tamanhos o chamador declara explicitamente
(`groupSizes`, soma = n). Para cada grupo g: participação no total
(soma do grupo/S), participação populacional (tamanho/n), médias
do grupo e razão média-do-grupo/média-geral, tudo racional exato
reduzido; acumuladas populacional e de valor ao fim do grupo
(pontos da curva de Lorenz nas fronteiras declaradas). Difere de
Lorenz (061, todos os postos), Palma/CRk (058/059, extremos
fixos) e Gini/Hoover (055/056, índice único): aqui a partição é
declarada e auditável grupo a grupo. População, janela, partição,
escala e arredondamento oficiais: gate.

## Contrato
- Entrada exata `{ valuesCents, groupSizes, scaleDigits, rounding }`,
  sem chave extra/ausente/padrão; `scaleDigits` 0..18.
- Série de 1..1.000 `bigint` não-negativos, teto 256 bits;
  duplicados/zeros contam; entrada nunca mutada (ordenação sobre
  cópia). Soma zero ou negativo lança `RangeError`.
- `groupSizes`: 1..n inteiros ≥1 somando exatamente n; soma
  diferente lança `RangeError`, não-inteiro/≤0 idem, não-array
  `TypeError`. Nada corrigido/saturado/completado.
- Saída auditável por grupo: postos inicial/final, tamanho, soma,
  min/max do grupo, participações e acumuladas reduzidas,
  participação escalada com `isExactScaled`, média do grupo e
  razão de médias reduzidas; S, média geral, min/max, contagem.
  Arredondamento: truncate/floor→baixo, ceil→cima, half-up
  empate p/ cima, half-even empate par.
- Malformado lança `TypeError`/`RangeError`.

## Fora de escopo
Endpoint, migration, UI, integração; partições oficiais
(quintis/decis), ponderação e janelas oficiais são fatias
próprias (gate).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 população/janela/exclusões;
V-03 partição/escala/arredondamento oficiais; V-04 tetos no fluxo
real; V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1–G9 sintéticos. `npm run check`/`npm test` quando houver
`package-lock`/dependências (AGENTS.md).
