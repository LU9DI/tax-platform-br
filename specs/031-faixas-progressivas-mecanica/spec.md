# 031 — Mecânica pura de faixas progressivas (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded: módulo puro
`src/domain/progressiveBrackets.ts` + golden sintéticos
`tests/progressiveBrackets.test.ts`, em branch própria sobre a base
`b3d77c5`, sem empilhar as specs 016–030 (branches paralelas).
Não-colisão conferida na base: `progressiveBracket`/`faixas-progressivas`
não aparece em `src/`, `tests/` nem `specs/`. A 024 aplica basis points
sobre uma base única e a 023 rateia por maior resto — nenhuma fatia
base por faixas marginais com breakdown por faixa. Títulos dos PRs
abertos não conferidos (`gh` sem autenticação, como nas specs
024–030) — conferência pendente antes de qualquer PR desta fatia.

**Isto é só mecânica aritmética, não regra alguma.** Faixas, limites e
alíquotas são parâmetros do chamador; nenhum valor legal está
hardcoded. Qual tabela vale, para qual tributo/regime/vigência, se a
incidência oficial é marginal ou sobre o todo, deduções/parcelas a
deduzir e onde o arredondamento oficial acontece são decisões do gate
V-01..V-06 abaixo (fonte oficial + revisão de contador).

## Objetivo
Pré-requisito mecânico reutilizável e exato (BigInt, sem float) para
fluxos futuros com incidência por faixas, separado da seleção da
regra, conforme `.agents/skills/tax-rule-verification/SKILL.md`. Sem
isso, cada uso reinventaria fatiamento marginal e arredondamento — onde
o erro clássico é aplicar a alíquota da faixa do topo sobre a base
inteira, ou arredondar por faixa quando o oficial arredonda no total
(ou vice-versa), sem deixar a escolha explícita.

## Contrato
- Entrada exata `{ baseCents, brackets, rounding, roundingStage }`,
  sem chave extra/ausente e sem padrão: `rounding`
  (`truncate|ceil|half-up|half-even`) e `roundingStage`
  (`per-bracket|total`) são obrigatórios.
- `baseCents`: `bigint >= 0`, teto de sanidade 256 bits. Nada é
  convertido de `number`/`string`.
- `brackets`: 1..1.000 itens `{ upToCents, rateBps }` exatos;
  `upToCents` estritamente crescente, `null` (sem teto) só na última
  faixa e obrigatório nela — base nunca fica descoberta nem é
  estendida em silêncio. `rateBps` `bigint` em `[0, 1_000_000]`
  (teto de sanidade anti-DoS, não regra).
- Fatia marginal: cada faixa tributa só
  `min(base, upTo) - limite inferior` (nunca negativo); base exatamente
  no limite fica nas faixas inferiores. Imposto exato da fatia =
  `taxableCents * rateBps / 10000`, exposto como `exactNumerator`
  (sobre 10.000) no breakdown auditável
  (`index/lowerCents/upToCents/taxableCents/rateBps/exactNumerator/taxCents`).
- `roundingStage="per-bracket"`: arredonda cada fatia e soma;
  `taxCents` por fatia preenchido. `"total"`: soma os numeradores
  exatos e arredonda uma vez; `taxCents` por fatia é `null` para não
  implicar arredondamento que não houve. Os dois podem diferir (G6) —
  a escolha é do chamador/gate, nunca padrão.
- Malformado lança `TypeError`/`RangeError`; nada é ordenado,
  corrigido ou saturado. Determinístico, sem locale/aleatoriedade.

## Fora de escopo (v1)
- Endpoint, migration, seed, UI e qualquer integração.
- Tabela/faixa/alíquota real, parcela a deduzir, dedução, isenção,
  vigência e seleção de regime — tudo gate.
- Incidência sobre o todo (não marginal), alíquota efetiva exibida e
  formatação pt-BR (025) — se um uso real exigir, entra com parâmetro
  explícito antes do uso.

## Gate de verificação — V-01..V-06 (pendente, bloqueia uso real)
Antes de aplicar faixa real alguma:
- V-01: tributo/fluxo alvo e fundamento (norma/fonte oficial da tabela).
- V-02: limites, alíquotas, vigência, regime e exceções conferidos
  contra fonte oficial e exemplos oficiais, não contra memória.
- V-03: incidência oficial (marginal vs. todo), parcela a deduzir/
  deduções e etapa/modo de arredondamento oficiais.
- V-04: janela de valores aceitável e tetos no fluxo real.
- V-05: comportamento de erro no contexto (rejeitar vs. sinalizar).
- V-06: revisão e sign-off de contador sobre V-01..V-05.

## Verification
Golden sintéticos G1–G9 em `tests/progressiveBrackets.test.ts` (base
zero/faixa zero, marginal vs. todo, fronteira exata no limite, faixa
única aberta, modos de arredondamento em meio centavo incl. half-even,
per-bracket vs. total divergentes, malformado sem correção, precisão
além de 2^53 e tetos, varredura soma-das-fatias/monotonicidade).
Valores inventados, sem alegação de tabela ou regra. Rodar
`npm run check`/`npm test` (AGENTS.md) quando o ambiente tiver
`package-lock`/dependências.
