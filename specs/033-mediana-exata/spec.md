# 033 — Mecânica pura de mediana exata (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded: módulo puro
`src/domain/median.ts` + golden sintéticos `tests/median.test.ts`, em
branch própria sobre a base `b3d77c5`, sem empilhar as specs 016–032
(branches paralelas). Não-colisão conferida na base: `median|mediana`
só aparece como fora-de-escopo da 032. A 032 é média ponderada e a
030 é fração racional genérica — nenhuma ordena amostra nem trata
convenção de contagem par. Títulos dos PRs abertos não conferidos
(`gh` sem autenticação, como nas specs 024–032) — conferência
pendente antes de qualquer PR.

**Isto é só estatística descritiva, não regra alguma.** Valores são
parâmetros do chamador; nenhum valor legal está hardcoded. O que
entra na amostra, em que janela, com que exclusões, com que
convenção para contagem par e com que arredondamento oficial são
decisões do gate V-01..V-06 abaixo (fonte oficial + contador).

## Objetivo
Pré-requisito mecânico reutilizável e exato (BigInt, sem float) para
fluxos futuros que precisem de mediana (valor típico robusto a
outliers), separado da seleção da regra, conforme
`.agents/skills/tax-rule-verification/SKILL.md`. Sem isso, cada uso
reinventaria ordenação em float — onde o erro clássico é perder
centavos além de 2^53, mutar a amostra do chamador ao ordenar, ou
escolher lower/upper/mean para contagem par sem deixar a escolha
explícita.

## Contrato
- Entrada exata `{ valuesCents, evenStrategy, rounding }`, sem chave
  extra/ausente e sem padrão: `evenStrategy` (`mean|lower|upper`) e
  `rounding` (`truncate|ceil|floor|half-up|half-even`) obrigatórios,
  mesmo quando a contagem ímpar não os usa.
- `valuesCents`: 1..1.000 itens `bigint` com sinal, teto de sanidade
  256 bits. Nada é convertido de `number`/`string`, descartado ou
  deduplicado; duplicados e zeros contam.
- Ímpar: valor central da cópia ordenada. Par: `lower`/`upper` é o
  central inferior/superior; `mean` é a média exata dos dois
  centrais, exposta reduzida como `exactNumerator/exactDenominator`
  (denominador 1 ou 2) junto de `sortedValuesCents` e
  `middleValuesCents`, para auditoria sem re-derivar.
- A entrada do chamador nunca é mutada (ordenação sobre cópia).
- Semântica de arredondamento com sinal, explícita (só `mean` par):
  `truncate` em direção a zero, `ceil` para +∞, `floor` para −∞,
  `half-up` mais próximo com empate para longe de zero, `half-even`
  mais próximo com empate para o par.
- Malformado lança `TypeError`/`RangeError`; nada é corrigido ou
  saturado. Determinístico, sem locale/aleatoriedade.

## Fora de escopo (v1)
- Endpoint, migration, seed, UI e qualquer integração.
- Janela/período, exclusões e seleção de regime — gate.
- Quantil/percentil interpolado, média móvel, geométrica/harmônica
  e desvio — se um uso real exigir, entra como fatia própria.

## Gate de verificação — V-01..V-06 (pendente, bloqueia uso real)
Antes de aplicar mediana real alguma:
- V-01: fluxo alvo e fundamento (norma/fonte oficial que exige a mediana).
- V-02: amostra, janela e exclusões conferidos contra fonte oficial
  e exemplos oficiais, não contra memória.
- V-03: convenção oficial de contagem par e arredondamento/sinal.
- V-04: janela de valores aceitável e tetos no fluxo real.
- V-05: comportamento de erro no contexto (rejeitar vs. sinalizar).
- V-06: revisão e sign-off de contador sobre V-01..V-05.

## Verification
Golden sintéticos G1–G9 em `tests/median.test.ts` (entrada única,
ímpar desordenado sem mutar entrada, par mean .5 half-even/half-up,
lower/upper vs. mean, sinal nos modos direcionais, duplicados/zeros,
malformado sem correção, precisão além de 2^53, varredura
min≤mediana≤max e invariância a permutação). Valores inventados, sem
alegação de regra. Rodar `npm run check`/`npm test` (AGENTS.md)
quando o ambiente tiver `package-lock`/dependências.
