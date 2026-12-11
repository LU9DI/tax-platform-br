# 022 — Mecânica pura de contagem de prazos (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded: módulo puro
`src/domain/deadlineCounting.ts` + golden sintéticos
`tests/deadlineCounting.test.ts`. Complementa a spec 016
(feriados/dias úteis no vencimento, branch paralela sobre a mesma
base): lá o calendário brasileiro entra com fonte por feriado; aqui a
contagem é mecânica genérica e o calendário é **dado fornecido pelo
chamador**, sem nenhum calendário, prazo ou regra legal hardcoded nem
buscado. Na integração futura, as datas da spec 016 podem alimentar o
parâmetro `holidays` — este módulo não a importa (não está na base
`b3d77c5`). Não colide com 016–021 (branches paralelas, sem empilhar):
busca por `prazo|contagem|deadline|businessDay|dia[s]? útil` em
`src/`, `specs/`, `tests/` e README na base `b3d77c5` só encontrou
`cancellation_deadline` da opção IBS/CBS (data gravada em regra, sem
mecânica de contagem). Títulos dos PRs abertos #38–#53 não puderam ser
conferidos nesta rodada (`gh` sem autenticação no ambiente); a spec
016 já registra que #49 reusa prazos existentes sem feriados e #52
declarou feriados fora de escopo — nenhum dos dois é mecânica de
contagem genérica, mas a conferência de títulos fica pendente para
antes de qualquer PR desta fatia.

## Objetivo
Calcular a data final de um prazo de forma determinística e
reproduzível a partir de parâmetros explícitos, separada da seleção
da regra, conforme `.agents/skills/tax-rule-verification/SKILL.md`.
É pré-requisito de qualquer fluxo futuro que precise contar dias
(obrigação, intimação, janela de opção) sem antecipar qual regime
vale: corridos ou úteis, se o dia inicial conta, se o vencimento
prorroga e qual calendário de feriados se aplica são decisões do
gate V-01..V-07, não padrões silenciosos do módulo.

## Contrato
- Entrada, **tudo obrigatório e sem padrão**: `startDate` (data civil
  ISO `YYYY-MM-DD`, anos 0001–9999), `dayCount` (inteiro ≥ 0),
  `counting` (`"calendar"` todo dia civil conta | `"business"` só
  conta dia útil), `startDay` (`"exclude"` contagem começa no dia
  seguinte ao inicial | `"include"` começa no próprio dia inicial),
  `endAdjustment` (`"none"` mantém vencimento nominal mesmo em dia
  não útil | `"postpone-to-next-business-day"` avança até o próximo
  dia útil), `weekendWeekdays` (dias da semana não úteis, 0 =
  domingo … 6 = sábado, como dado — o módulo não presume sábado/
  domingo) e `holidays` (calendário de dias não úteis como dado,
  datas ISO; pode ser vazio). Dia útil = fora de `weekendWeekdays`
  e fora de `holidays`.
- Semântica de contagem: caminha dia a dia a partir do início da
  contagem (dia inicial em `"include"`, dia seguinte em `"exclude"`)
  contando só dias que contam no tipo escolhido; o vencimento
  nominal é o dia em que a contagem atinge `dayCount`. Em
  `"business"` + `"include"`, dia inicial não útil não consome
  contagem (o primeiro dia útil a partir dele conta) — se a regra
  real desloca o termo inicial de outro jeito, é do gate V-03.
  `dayCount` 0 é identidade: vencimento nominal = dia inicial nos
  dois modos de `startDay` (`endAdjustment` ainda pode prorrogar).
- Ajuste de fim: em `"postpone-to-next-business-day"`, vencimento
  nominal em dia não útil avança até o próximo dia útil (vale também
  para contagem `"calendar"` e `dayCount` 0; em `"business"` com
  `dayCount` > 0 o nominal já é útil e o ajuste é no-op).
  Antecipação do vencimento não é modelada nesta fatia (gate V-04).
- Saída: breakdown para auditoria — eco normalizado da entrada
  (`startDate`, `dayCount`, `counting`, `startDay`, `endAdjustment`,
  `weekendWeekdays` ordenado, `holidays` ordenado e deduplicado),
  `countedDates` (datas que consumiram a contagem, em ordem),
  `nominalEndDate`, `endDate`, `adjustmentDays` (deslocamento da
  prorrogação) e `elapsedCalendarDays` (dias civis do início ao
  vencimento final). Entrada + breakdown reproduzem o resultado
  exatamente; a entrada não é mutada.
- Determinismo: datas civis sem hora nem fuso; aritmética inteira
  sobre o número do dia civil (days-from-civil), sem `Date`, sem
  `Date.now` e sem fuso implícito — mesmo resultado em qualquer
  máquina, horário e fuso.
- Parâmetros inválidos lançam erro explícito, nunca normalizam:
  data malformada ou inexistente (`2026-02-30`, `2026-13-01`,
  datetime com fuso, ano 0000), `dayCount` negativo/não inteiro/
  NaN/Infinity, enum ausente ou desconhecido, campo desconhecido na
  entrada, `weekendWeekdays`/`holidays` ausentes ou malformados,
  dia da semana fora de 0–6 ou duplicado. O calendário inteiro é
  validado antes do cálculo: feriado malformado lança mesmo quando
  a combinação de parâmetros não o usaria. Se a contagem é
  `"business"` ou há prorrogação, `weekendWeekdays` com os 7 dias
  lança erro (não existiria dia útil); em `"calendar"` + `"none"`
  é aceito, pois nada precisa de dia útil.
- Overflow lança erro em vez de devolver data fora do suporte:
  contagem ou prorrogação que passe de `9999-12-31`. Tetos de
  sanidade (não são regra legal): `dayCount` e `holidays` de no
  máximo 36.500 (100 anos de dias) e caminhada de prorrogação de no
  máximo 3.660 dias (calendário que bloqueie mais que isso lança
  erro em vez de travar).

## Fora de escopo (v1)
- Endpoint, migration, seed, UI e qualquer integração ou busca de
  calendário/prazo (fonte oficial, tabela de feriados, agenda de
  obrigações).
- Seleção da regra: qual prazo vale para qual obrigação/regime,
  termo inicial jurídico (fato gerador, intimação, publicação),
  suspensão/interrupção da contagem (recesso, indisponibilidade de
  sistema), deslocamento do termo inicial que cai em dia não útil e
  antecipação de vencimento — tudo do gate, com extensão do módulo
  se a regra real exigir.
- Horário limite e fuso do vencimento (a mecânica é só de data
  civil) e contagem em meses/anos (só dias).
- Qualquer prazo, calendário ou regra real.

## Gate de verificação — V-01..V-07 (pendente, bloqueia uso real)
Antes de qualquer chamador passar parâmetros reais, fixar um prazo
ou exibir uma data ao usuário, verificar em fonte oficial e
registrar fonte, vigência, perfil do contribuinte, versão do
calendário e data de revisão, com revisão de contador:
- V-01: prazo aplicável ao regime/ente/obrigação (quantidade de
  dias, fonte primária, vigência) e termo inicial jurídico — qual
  fato dispara a contagem e como ele é provado/registrado — sem
  presumir que o prazo de um regime vale para outro.
- V-02: tipo de contagem (corridos vs. úteis) e definição de dia
  útil do regime (expediente bancário, forense ou do órgão; ponto
  facultativo; feriado estadual/municipal do contribuinte; recesso)
  — é o que preenche `counting`, `weekendWeekdays` e `holidays`.
- V-03: inclusão/exclusão do dia inicial e do dia final, termo
  inicial em dia não útil (começa no próximo útil? conta mesmo
  assim?) e suspensão/interrupção durante a contagem — a mecânica
  atual não modela suspensão nem deslocamento do início.
- V-04: vencimento em dia não útil — prorroga, antecipa ou mantém —
  e horário limite/fuso/meio de cumprimento; antecipação exigiria
  estender `endAdjustment` antes do uso.
- V-05: calendário de feriados — fonte, âmbito (nacional/estadual/
  municipal), vigência e atualização anual, snapshot/versionamento
  para reproduzir contagem passada (a spec 016 é a candidata a
  fornecer o calendário nacional com fonte por feriado).
- V-06: interação com fluxos existentes (vencimentos da spec 016,
  janelas da opção IBS/CBS, alertas de obrigação) sem duplicar
  obrigação nem divergir da data já gravada/exibida.
- V-07: revisão e sign-off de contador sobre V-01..V-06 antes de
  produção.

## Verification
Golden sintéticos G1–G12 em `tests/deadlineCounting.test.ts`
(corridos inclui/exclui e zero identidade, prorrogação sobre fim de
semana e feriado sintético, úteis pulando fim de semana/feriado,
início não útil incluído, fim de semana como dado do chamador
inclusive vazio e 7 dias, fronteiras de mês/ano/bissexto inclusive
regra secular, breakdown normalizado sem mutar a entrada, datas
malformadas rejeitadas sem normalização, parâmetros inválidos sem
padrão implícito, overflow além de `9999-12-31` e invariantes em
varredura contagem × início × ajuste × 0–10 dias). Datas, fins de
semana e feriados dos testes são inventados e não representam
prazos nem calendários legais. Rodar `npm run check` e `npm test`
(AGENTS.md); dados sempre sintéticos, sem alegação de validação
legal.
