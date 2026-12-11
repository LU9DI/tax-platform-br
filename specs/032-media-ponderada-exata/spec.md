# 032 — Mecânica pura de média ponderada exata (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded: módulo puro
`src/domain/weightedAverage.ts` + golden sintéticos
`tests/weightedAverage.test.ts`, em branch própria sobre a base
`b3d77c5`, sem empilhar as specs 016–031 (branches paralelas).
Não-colisão conferida na base: `weighted|ponderada|toleran` não aparece
em `src/`, `tests/` nem `specs/`. A 023 rateia um total por pesos
(maior resto) e a 030 é fração racional genérica — nenhuma calcula
média ponderada de valores com sinal e arredondamento explícito.
Títulos dos PRs abertos não conferidos (`gh` sem autenticação, como
nas specs 024–031) — conferência pendente antes de qualquer PR.

**Isto é só mecânica aritmética, não regra alguma.** Valores e pesos
são parâmetros do chamador; nenhum valor legal está hardcoded. O que
entra na média, com que peso (dias, quantidade, receita...), em que
janela, com que exclusões e com que arredondamento oficial são
decisões do gate V-01..V-06 abaixo (fonte oficial + contador).

## Objetivo
Pré-requisito mecânico reutilizável e exato (BigInt, sem float) para
fluxos futuros que precisem de média ponderada (custo médio, alíquota
média, média de saldos), separado da seleção da regra, conforme
`.agents/skills/tax-rule-verification/SKILL.md`. Sem isso, cada uso
reinventaria soma ponderada em float — onde o erro clássico é perder
centavos além de 2^53, tratar média indefinida (peso total zero) como
0, ou arredondar negativo para o lado errado sem deixar a escolha
explícita.

## Contrato
- Entrada exata `{ entries, rounding }`, sem chave extra/ausente e sem
  padrão: `rounding`
  (`truncate|ceil|floor|half-up|half-even`) é obrigatório.
- `entries`: 1..1.000 itens `{ valueCents, weight }` exatos;
  `valueCents` é `bigint` com sinal, teto de sanidade 256 bits;
  `weight` é `bigint >= 0`, teto 128 bits. Nada é convertido de
  `number`/`string`.
- Peso zero é aceito, listado no breakdown e não afeta o resultado;
  peso **total** zero lança `RangeError` — média indefinida nunca
  vira 0 em silêncio.
- Média exata = `Σ valueCents*weight / Σ weight`, exposta reduzida
  como `exactNumerator/exactDenominator` (denominador > 0) junto de
  `totalWeight` e do breakdown por entrada
  (`index/valueCents/weight/contributionNumerator`), para auditoria
  sem re-derivar.
- Semântica de arredondamento com sinal, explícita: `truncate` em
  direção a zero, `ceil` para +∞, `floor` para −∞, `half-up` mais
  próximo com empate para longe de zero, `half-even` mais próximo com
  empate para o par. Os modos divergem em média negativa (G5/G6) — a
  escolha é do chamador/gate, nunca padrão.
- Malformado lança `TypeError`/`RangeError`; nada é ordenado,
  descartado, corrigido ou saturado. Determinístico, sem
  locale/aleatoriedade.

## Fora de escopo (v1)
- Endpoint, migration, seed, UI e qualquer integração.
- Janela/período, exclusões, peso legal e seleção de regime — gate.
- Mediana, média móvel, média geométrica/harmônica e desvio — se um
  uso real exigir, entra como fatia própria antes do uso.

## Gate de verificação — V-01..V-06 (pendente, bloqueia uso real)
Antes de aplicar média real alguma:
- V-01: fluxo alvo e fundamento (norma/fonte oficial que exige a média).
- V-02: valores, pesos, janela e exclusões conferidos contra fonte
  oficial e exemplos oficiais, não contra memória.
- V-03: modo de arredondamento oficial e tratamento de sinal/empate.
- V-04: janela de valores aceitável e tetos no fluxo real.
- V-05: comportamento de erro no contexto (rejeitar vs. sinalizar),
  incluindo peso total zero.
- V-06: revisão e sign-off de contador sobre V-01..V-05.

## Verification
Golden sintéticos G1–G9 em `tests/weightedAverage.test.ts` (entrada
única, pesos iguais, peso dominante, peso zero/total zero, sinal nos
modos direcionais, empate half-up vs. half-even nos dois sinais,
malformado sem correção, precisão além de 2^53, varredura
min≤média≤max e invariância a escalar pesos). Valores inventados, sem
alegação de regra. Rodar `npm run check`/`npm test` (AGENTS.md)
quando o ambiente tiver `package-lock`/dependências.
