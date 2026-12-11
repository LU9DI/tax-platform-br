# 029 — Mecânica pura de data civil ISO YYYY-MM-DD (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded: módulo puro
`src/domain/civilDate.ts` + golden sintéticos
`tests/civilDate.test.ts`, em branch própria sobre a base
`b3d77c5`, sem empilhar as specs 016–028 (branches paralelas).
Não-colisão conferida: na base `b3d77c5`, `civilDate`/`CivilDate`
não aparece em `src/`, `tests/` nem `specs/`. Nas specs 016–028, a
016 decide dia **útil**/feriado e vencimento DAS-MEI sobre datas, a
022 conta **prazo** (`computeDeadlineDate`: calendário/útil, inclui/
exclui dia inicial, prorrogação) e a 028 manipula competência
`YYYY-MM` — nenhuma expõe parse estrito `YYYY-MM-DD` reutilizável,
ordinal inteiro, soma/diferença de dias corridos, dia da semana ISO
ou enumeração de datas como mecânica genérica (o bissexto nelas é
interno, não exportado). Títulos dos PRs abertos não conferidos
nesta rodada (`gh` sem autenticação, como nas specs 024–028) —
conferência pendente antes de qualquer PR desta fatia.

**Isto é só mecânica de calendário civil, não regra de prazo,
vencimento ou obrigação alguma.** O módulo manipula o rótulo
`YYYY-MM-DD`: valida (dia inexistente lança), ordena, soma/subtrai
dias corridos, mede diferença, dá o dia da semana ISO e enumera
faixa inclusiva. Ele não afirma quando algo vence, como prazo é
contado, se um dia é útil/feriado, nem o que acontece em fim de
semana — tudo isso é 016/022 e do gate V-01..V-06 abaixo (fonte
oficial + revisão de contador).

## Objetivo
Pré-requisito mecânico reutilizável e exato (BigInt, sem float, sem
`Date`/fuso) para fluxos futuros que precisem aritmética de datas
civis já decididas (ex.: diferença entre duas datas, enumerar dias
de um período, compor com os intervalos inteiros da spec 027 via
ordinal), separado da seleção da regra, conforme
`.agents/skills/tax-rule-verification/SKILL.md`. Sem isso, cada uso
reinventaria parse com `split`/`Number` ou `new Date(...)` — que
normaliza `2026-02-30` para março em silêncio, depende de fuso
horário e diverge em ano de 2 dígitos e faixa invertida "corrigida".

## Contrato
- Data civil: string canônica `YYYY-MM-DD`, ano `0001`..`9999`, mês
  `01`..`12`, dia existente no mês (gregoriano proléptico, bissexto
  divisível por 4, exceto séculos não divisíveis por 400: 1900-02-29
  não existe, 2000-02-29 existe). Parse estrito: exatamente 4
  dígitos, hífen, 2 dígitos, hífen, 2 dígitos — sem espaços, sinal,
  hora/fuso, separador alternativo nem zero à esquerda omitido.
  Não-`string` lança `TypeError`; formato ou faixa inválidos lançam
  `RangeError`. Nada é aparado, convertido ou normalizado.
- `parseCivilDateValue(value)` → `{ year, month, day }` (BigInt);
  `formatCivilDate({ year, month, day })` → `YYYY-MM-DD`, validando
  os componentes (2026-02-30 lança, nunca vira março).
- `civilDateOrdinal(value)` → `bigint` (dias corridos desde
  0001-01-01 = 0 até 9999-12-31 = `MAX_CIVIL_DATE_ORDINAL =
  3_652_058`) e `civilDateFromOrdinal(ordinal)` → `YYYY-MM`; fora
  da faixa lança `RangeError`. A origem do ordinal é convenção
  mecânica (ponte para mecânicas sobre inteiros, ex. 027), não marco
  legal nem época Unix.
- `compareCivilDates(a, b)` → `-1 | 0 | 1` cronológico; ambas
  validadas. (Na forma canônica a ordem lexicográfica coincide, mas
  o contrato é o cronológico validado, não o textual.)
- `addCivilDays(value, offsetDays: bigint)` — dias **corridos**,
  deslocamento pode ser negativo ou zero, com virada de mês/ano e
  bissexto exatos; não-`bigint` lança `TypeError` (sem conversão de
  `number`). Resultado fora de 0001-01-01..9999-12-31 lança
  `RangeError` — nunca dá a volta nem satura. Teto de sanidade
  `MAX_CIVIL_DAY_OFFSET = 3_652_058` dias de magnitude. Não pula fim
  de semana/feriado: não é contagem de prazo (022) nem ajuste de
  vencimento (016).
- `civilDaysBetween(from, to)` → `bigint` assinado `to - from`;
  vale `addCivilDays(from, between(from, to)) === to`.
- `civilWeekdayIso(value)` → `bigint` 1 = segunda … 7 = domingo
  (ISO 8601, gregoriano proléptico). É dado de calendário: **não**
  diz se o dia é útil ou feriado (016) e não ajusta nada.
- `enumerateCivilDates({ start, end, direction })` — faixa
  **inclusiva** nos dois extremos, um item por dia corrido, sem
  buracos nem duplicatas. `direction: "ascending" | "descending"` é
  obrigatória, sem padrão: faixa incompatível com o sentido pedido
  lança `RangeError` (nunca é invertida em silêncio); outro valor
  lança `TypeError`. Teto `MAX_ENUMERATED_CIVIL_DATES = 3_660`
  (~10 anos) por chamada.
- Determinístico, sem aleatoriedade/locale; aritmética só em BigInt.

## Fora de escopo (v1)
- Endpoint, migration, seed, UI e qualquer integração.
- Dia útil, feriado, vencimento, prorrogação e contagem de prazo
  (016/022 e gate); soma de meses/anos com clamp de fim de mês
  (competência mensal é a 028; clamp de dia 31 exige parâmetro
  explícito se um uso real pedir).
- Hora, fuso horário, timestamp, formatos alternativos de entrada
  (`DD/MM/YYYY` etc.) e ano zero/negativo — se um uso real exigir,
  entra com parâmetro/conversão explícitos antes do uso, nunca por
  padrão.
- Ordenação/fusão de conjuntos de datas (compor ordinal + spec 027
  no chamador, se o gate aprovar a semântica).

## Gate de verificação — V-01..V-06 (pendente, bloqueia uso real)
Antes de manipular data real alguma:
- V-01: obrigação/fluxo alvo e fundamento (norma/fonte oficial que
  define qual data vale e para quê).
- V-02: como a data é determinada a partir do fato (fato gerador,
  regime, exceções) e conferência contra exemplos oficiais, não
  contra memória de implementação.
- V-03: vencimento, contagem e ajustes (dias corridos ou úteis,
  feriado/fim de semana, prorrogação) — este módulo não decide nada
  disso; a composição com 016/022 precisa da fonte de cada passo.
- V-04: uso de ordinal e dia da semana ISO no fluxo (são dados
  mecânicos; confirmar que a fonte usa calendário gregoriano e que
  nenhum ajuste legal se aplica ao extremo/dia usado).
- V-05: comportamento de erro no contexto (rejeitar vs. sinalizar),
  janela de anos aceitável e limites de magnitude (tetos bastam?).
- V-06: revisão e sign-off de contador sobre V-01..V-05.

## Verification
Golden sintéticos G1–G9 em `tests/civilDate.test.ts` (parse/format
round-trip, malformado e dia inexistente sem normalização, âncoras
de ordinal e inverso exato, comparação e diferença assinada, soma
com virada de mês/ano/bissexto e negativos, overflow/tetos na
fronteira, dia da semana ISO, enumeração inclusiva nos dois
sentidos com teto exato e sentido obrigatório sem auto-inversão, e
varredura dia a dia 1999–2039 contra incremento ingênuo + soma
anual 365/366). Valores inventados, sem alegação de regra de prazo
ou obrigação. Rodar `npm run check`/`npm test` (AGENTS.md) quando o
ambiente tiver `package-lock`/dependências.
