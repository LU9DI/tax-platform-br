# 028 — Mecânica pura de competência mensal YYYY-MM (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded: módulo puro
`src/domain/competenceMonth.ts` + golden sintéticos
`tests/competenceMonth.test.ts`, em branch própria sobre a base
`b3d77c5`, sem empilhar as specs 016–027 (branches paralelas).
Não-colisão conferida por busca: na base `b3d77c5`, `compet` não
aparece em `src/` nem `tests/`; nas specs 016–027, "competência" só
existe na 016 como parâmetro `(competenceYear, competenceMonth)`
numérico de `dasMeiDueDate` (regra de vencimento DAS-MEI) — não há
parse/validação `YYYY-MM`, comparação, soma/diferença de meses nem
enumeração de competências em nenhuma delas. A 022 trata datas civis
`YYYY-MM-DD` para contagem de prazo (bissexto interno, não exportado)
e a 016 tem `lastBusinessDayOfMonth` (último dia **útil**); primeiro/
último dia **civil** do mês como dado calculado não existe em
nenhuma — entra aqui sem colidir, explicitamente sem ser dia útil
nem vencimento. Títulos dos PRs abertos não conferidos nesta rodada
(`gh` sem autenticação, como nas specs 024–027) — conferência
pendente antes de qualquer PR desta fatia.

**Isto é só mecânica de calendário civil, não regra de obrigação
alguma.** O módulo manipula o rótulo mensal `YYYY-MM`: valida,
ordena, soma/subtrai meses, mede diferença, enumera faixa inclusiva
e calcula primeiro/último dia civil do mês. Ele não afirma que
obrigação alguma seja mensal, qual competência vale para um fato
gerador, quando algo vence, nem o que acontece em feriado ou fim de
semana — tudo isso é do gate V-01..V-06 abaixo (fonte oficial +
revisão de contador).

## Objetivo
Pré-requisito mecânico reutilizável e exato (BigInt, sem float, sem
`Date`/fuso) para fluxos futuros que precisem manipular competências
mensais já decididas (ex.: enumerar competências de um período,
avançar N meses, compor com os intervalos inteiros da spec 027 via
índice do mês), separado da seleção da regra, conforme
`.agents/skills/tax-rule-verification/SKILL.md`. Sem isso, cada uso
reinventaria parse com `split`/`Number`, soma com `Date` (fuso e
overflow de dia 31) e comparação lexicográfica implícita — exatamente
onde as convenções divergem (mês 13 normalizado em silêncio, ano de
2 dígitos, faixa invertida "corrigida").

## Contrato
- Competência: string canônica `YYYY-MM`, ano `0001`..`9999`, mês
  `01`..`12`. Parse estrito: exatamente 4 dígitos, hífen, 2 dígitos —
  sem espaços, sinal, ano/mês sem zero à esquerda, separador
  alternativo nem dia. Não-`string` lança `TypeError`; formato ou
  faixa inválidos lançam `RangeError`. Nada é aparado ou convertido.
- `parseCompetenceMonthValue(value)` → `{ year: bigint, month: bigint }`;
  `formatCompetenceMonth({ year, month })` → `YYYY-MM`, validando os
  componentes (mês 13 lança, nunca normaliza para o ano seguinte).
- `competenceMonthIndex(value)` → `bigint` (`ano * 12 + mês - 1`) e
  `competenceMonthFromIndex(index)` → `YYYY-MM`; índice fora de
  `0001-01`..`9999-12` lança `RangeError`. A origem do índice é
  convenção mecânica (ponte para mecânicas sobre inteiros, ex. 027),
  não marco legal.
- `compareCompetenceMonths(a, b)` → `-1 | 0 | 1` cronológico; ambas
  validadas. (Na forma canônica a ordem lexicográfica coincide, mas
  o contrato é o cronológico validado, não o textual.)
- `addCompetenceMonths(value, offsetMonths: bigint)` — deslocamento
  pode ser negativo ou zero, com virada de ano exata; não-`bigint`
  lança `TypeError` (sem conversão de `number`). Resultado fora de
  `0001-01`..`9999-12` lança `RangeError` — nunca dá a volta nem
  satura. Teto de sanidade `MAX_COMPETENCE_MONTH_OFFSET = 119_988`
  meses de magnitude.
- `competenceMonthsBetween(from, to)` → `bigint` assinado `to - from`;
  vale `addCompetenceMonths(from, between(from, to)) === to`.
- `enumerateCompetenceMonths({ start, end, direction })` — faixa
  **inclusiva** nos dois extremos, um item por mês, sem buracos nem
  duplicatas. `direction: "ascending" | "descending"` é obrigatória,
  sem padrão: faixa incompatível com o sentido pedido lança
  `RangeError` (nunca é invertida em silêncio); outro valor lança
  `TypeError`. Teto `MAX_ENUMERATED_COMPETENCE_MONTHS = 1_200`
  (100 anos) por chamada.
- `competenceMonthCivilBounds(value)` →
  `{ firstDay: "YYYY-MM-01", lastDay: "YYYY-MM-DD", daysInMonth: bigint }`,
  com comprimento civil gregoriano proléptico e bissexto correto
  (divisível por 4, exceto séculos não divisíveis por 400: 1900-02
  tem 28, 2000-02 tem 29), sem `Date`/fuso. É dado de calendário:
  **não** é dia útil (016), **não** é vencimento e **não** ajusta
  feriado/fim de semana.
- Determinístico, sem aleatoriedade/locale; aritmética só em BigInt.

## Fora de escopo (v1)
- Endpoint, migration, seed, UI e qualquer integração.
- Periodicidade de obrigação, competência de fato gerador, regime de
  caixa/competência contábil, vencimento, prorrogação por feriado,
  dia útil e contagem de prazo (016/022 e gate).
- Competência trimestral/anual/semestral, competência com dia
  (`YYYY-MM-DD` é data, não competência) e formatos alternativos de
  entrada (`MM/YYYY` etc.) — se um uso real exigir, entra com
  parâmetro/conversão explícitos antes do uso, nunca por padrão.
- Ordenação/fusão de conjuntos de competências (compor índice +
  spec 027 no chamador, se o gate aprovar a semântica).

## Gate de verificação — V-01..V-06 (pendente, bloqueia uso real)
Antes de manipular competência real alguma:
- V-01: obrigação/fluxo alvo e fundamento (norma/fonte oficial que
  define a periodicidade e o que "competência" significa nele).
- V-02: como a competência é determinada a partir do fato (data do
  fato, regime, exceções) e conferência contra exemplos oficiais,
  não contra memória de implementação.
- V-03: vencimento e ajustes (dia, mês seguinte ou não, feriado/fim
  de semana, dia útil) — este módulo não decide nada disso; a
  composição com 016/022 precisa da fonte de cada passo.
- V-04: uso de primeiro/último dia civil e do índice do mês no fluxo
  (são dados mecânicos; confirmar que a fonte usa calendário
  gregoriano e que nenhum ajuste legal se aplica ao extremo usado).
- V-05: comportamento de erro no contexto (rejeitar vs. sinalizar),
  janela de anos aceitável e limites de magnitude (tetos bastam?).
- V-06: revisão e sign-off de contador sobre V-01..V-05.

## Verification
Golden sintéticos G1–G9 em `tests/competenceMonth.test.ts` (parse/
format round-trip, malformado sem conversão, comparação e diferença
assinada, soma com virada de ano e negativos, overflow/tetos na
fronteira, enumeração inclusiva nos dois sentidos com teto exato,
sentido obrigatório sem auto-inversão, limites civis com bissexto
de século e varredura de 480 meses contra incremento ingênuo +
soma anual 365/366 em 1999–2039). Valores inventados, sem alegação
de regra de obrigação. Rodar `npm run check`/`npm test` (AGENTS.md)
quando o ambiente tiver `package-lock`/dependências.
