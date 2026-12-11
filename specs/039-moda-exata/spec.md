# 039 — Mecânica pura de moda exata (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded: módulo puro
`src/domain/mode.ts` + golden sintéticos `tests/mode.test.ts`, em
branch própria sobre a base `b3d77c5`, sem empilhar as specs 016–038
(branches paralelas). Não-colisão conferida na base: sem módulo de
moda. Títulos dos PRs abertos não conferidos (`gh` sem autenticação,
como nas specs 024–038) — conferência pendente antes de qualquer PR.

**Isto é só estatística descritiva, não regra alguma.** Valores são
parâmetros do chamador; nenhum valor legal está hardcoded. O que
entra na amostra, em que janela, com que exclusões, desempate oficial
e arredondamento são decisões do gate V-01..V-06 (fonte oficial +
contador).

## Objetivo
Pré-requisito mecânico reutilizável e exato (BigInt, sem float) para
valor mais frequente de uma amostra, separado da seleção da regra
(`.agents/skills/tax-rule-verification/SKILL.md`). Erros clássicos
evitados: float, desempate implícito por ordem de inserção, inventar
"sem moda" em amostra toda distinta, arredondamento implícito,
perder centavos além de 2^53.

## Contrato
- Entrada exata `{ valuesCents, selection, rounding }`, sem chave
  extra/ausente e sem padrão: `selection`
  (`all|smallest|largest`) e `rounding`
  (`truncate|ceil|floor|half-up|half-even`) obrigatórios.
- `valuesCents`: 1..1.000 valores `bigint` com sinal, teto 256 bits
  por valor. Nada convertido/descartado/deduplicado; duplicados e
  zeros contam; entrada do chamador nunca mutada.
- `modesCents`: todas as modas ordenadas crescente, sempre expostas;
  `selectedModesCents` aplica a seleção pedida. Amostra toda distinta
  ⇒ frequência 1 e todas são moda (`isUniqueMode=false`) — nunca
  inventa ausência. `frequencyPpm` = frequência/count×1.000.000
  arredondado pela convenção pedida. `count`/`distinctCount`
  auditáveis.
- Malformado lança `TypeError`/`RangeError`; nada corrigido/saturado.
  Determinístico, sem locale/aleatoriedade.

## Fora de escopo (v1)
- Endpoint, migration, seed, UI e qualquer integração.
- Janela/período, exclusões, desempate oficial — gate.
- Moda ponderada/agrupada (classes) — fatia própria se uso real exigir.

## Gate de verificação — V-01..V-06 (pendente, bloqueia uso real)
- V-01: fluxo alvo e fundamento (norma/fonte oficial que exige moda).
- V-02: amostra, janela e exclusões contra fonte/exemplos oficiais.
- V-03: desempate oficial e unidade/arredondamento da participação.
- V-04: janela de valores aceitável e tetos no fluxo real.
- V-05: comportamento de erro no contexto (rejeitar vs. sinalizar).
- V-06: revisão e sign-off de contador sobre V-01..V-05.

## Verification
Golden sintéticos G1–G9 em `tests/mode.test.ts` (moda única, empate
bimodal e seleções, toda distinta, negativos/zero, permutação sem
mutação, ppm por modo, translação/escala, malformado, >2^53 e
varredura). Valores inventados, sem alegação de regra. Rodar
`npm run check`/`npm test` (AGENTS.md) quando houver
`package-lock`/dependências.
