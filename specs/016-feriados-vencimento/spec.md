# Spec 016 — Feriados nacionais e dias úteis no vencimento (DAS-MEI)

## Status
Implementada 2026-12-11, fatia rumo a 4,5/5. Não duplica os PRs abertos
#38–#52: o #49 (automação) reusa os prazos existentes sem feriados, o #52
(carnê-leão) declarou "só fins de semana, sem feriados" como fora de escopo.
Este módulo é a base que os dois podem reusar depois.

## Problema (evidência)
`POST /:companyId/generate-mei` gravava o vencimento do DAS-MEI como dia 20
cru do mês seguinte à competência, mesmo caindo em sábado, domingo ou
feriado nacional. Ex.: competência 10/2026 → 2026-11-20 (sexta, feriado
nacional do Dia Nacional de Zumbi e da Consciência Negra), quando o
vencimento correto é 2026-11-23 (segunda). Obrigação com vencimento errado
gera alerta/vencida falsos e pode induzir pagamento com multa imaginária ou
atraso real em outros fluxos.

## Regra e fontes (revisadas 2026-12-11)
- DAS do Simples/MEI vence dia 20 do mês seguinte à competência; se o dia 20
  não for dia útil (sem expediente bancário), o prazo é prorrogado para o
  primeiro dia útil seguinte, nunca antecipado — Resolução CGSN nº 140/2018,
  art. 40 (perguntas e respostas do Simples Nacional / manual do PGMEI,
  Receita Federal; Agenda Tributária RFB de 11/2026 lista o DAS de 10/2026
  em 23/11/2026).
- Feriados nacionais fixos: Lei nº 662/1949, art. 1º (redação da Lei
  nº 10.607/2002): 01/01, 21/04, 01/05, 07/09, 02/11, 15/11, 25/12;
  Lei nº 6.802/1980: 12/10; Lei nº 14.759/2023: 20/11 (vigência desde a
  publicação em 22/12/2023, ou seja, primeiro feriado em 20/11/2024 — antes
  disso NÃO era feriado nacional e o calendário respeita isso).
- Paixão de Cristo (Sexta-feira Santa): consta como feriado nacional no
  calendário federal anual (ex.: Portaria MGI nº 11.460/2025 para 2026:
  03/04/2026), embora a Lei nº 9.093/1995, art. 2º, a trate no rol de
  feriados religiosos municipais. Sem expediente bancário; tratada como
  não útil com essa ressalva registrada.
- Carnaval (segunda e terça) e Corpus Christi: NÃO são feriados nacionais
  (ponto facultativo federal anual, mesma portaria), mas não há expediente
  bancário. Como o art. 40 fala em dia útil com expediente bancário, entram
  como não úteis por padrão, em categoria separada
  (`ponto_facultativo_sem_expediente_bancario`) e desligáveis por opção
  (`includeBankHolidays: false`). Quarta-feira de Cinzas tem expediente
  bancário parcial (a partir do meio-dia) e conta como dia útil.
- Datas móveis derivam da Páscoa pelo computus gregoriano (algoritmo
  anônimo/Meeus), sem tabela ano a ano.

## Implementação
- `src/domain/businessCalendar.ts` (puro, sem banco/rede):
  `easterSunday`, `brazilNationalHolidays(year)`,
  `brazilBankNonBusinessDays(year)`, `isBusinessDay(iso, options)`,
  `nextBusinessDay`, `previousBusinessDay`, `lastBusinessDayOfMonth`,
  `adjustDueDate(iso, "next" | "previous", options)` e
  `dasMeiDueDate(competenceYear, competenceMonth)`.
  Cada feriado carrega `name`, `kind` e `legalBasis` (rastreabilidade).
  Entradas validadas: ISO `YYYY-MM-DD` real, anos 1900–2200; opção
  `extraHolidays` permite feriados estaduais/municipais do contribuinte
  sem embutir legislação local no módulo.
- `generate-mei` passa a usar `dasMeiDueDate`. DASN-SIMEI (31/05) NÃO é
  ajustada nesta fatia: a prorrogação da declaração anual depende de ato
  específico da RFB em alguns anos (ambiguidade preservada, requer revisão
  de domínio) — ex.: 31/05/2026 é domingo e segue gravado como 31/05.

## Golden vectors (tests/businessCalendar.test.ts)
- DAS competência 10/2026: 2026-11-20 (feriado, sexta) → 2026-11-23.
- DAS competência 05/2026: 2026-06-20 (sábado) → 2026-06-22.
- DAS competência 08/2026: 2026-09-20 (domingo) → 2026-09-21.
- DAS competência 11/2026: 2026-12-20 (domingo) → 2026-12-21.
- DAS competência 12/2026: 2027-01-20 (quarta útil) → 2027-01-20.
- 20/11/2023 (antes da Lei 14.759/2023) é dia útil; 20/11/2024 não é.
- Páscoa 2026 = 2026-04-05; Sexta Santa 2026-04-03; Carnaval
  2026-02-16/17; Corpus Christi 2026-06-04.
- Último dia útil de 01/2026 = 2026-01-30 (31 é sábado) — base para o
  carnê-leão do PR #52 reusar com feriados.

## Fora de escopo / lacunas
- Feriados estaduais/municipais embutidos (só via `extraHolidays`).
- Ajuste da DASN-SIMEI e de outras obrigações (Simples PGDAS, DARF comum:
  alguns antecipam em vez de prorrogar — cada tributo tem regra própria;
  `adjustDueDate(..., "previous")` existe, mas nenhum fluxo o usa ainda).
- Reuso pelo sweep do PR #49 e pelo vencimento do carnê-leão do PR #52
  (conflito textual pequeno possível em `obligationRoutes.ts` com o #49;
  na integração, o gerador do #49 deve chamar `dasMeiDueDate` também,
  senão a chave de idempotência (company, code, due_date) pode duplicar
  obrigação com vencimento antigo vs. ajustado).
- Linhas já gravadas com vencimento cru não são migradas/corrigidas.
- Revisão de contador antes de afirmar validade legal (AGENTS.md).

## Verificação
`npm run check` e `npm test` (ver números no corpo do PR).
