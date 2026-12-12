# 139 — UI de alertas de obrigações

## Status
Implementado 2026-12-11, branch `feat/alertas-ui-139` sobre `dd2a8a1`
(spec 138). Item 3 de "Próximas evoluções" do `docs/SPEC_KIT.md`:
liga o endpoint de leitura da spec 137 ao painel. Sem envio
(e-mail/push), sem migration; sem Render/pagar/push/PR/merge.

## Contrato
- No painel da empresa, card "Alertas de obrigações" após as próximas
  obrigações: vencidas, de hoje e dos próximos 30 dias (até 8 itens,
  ordem do endpoint 137/135).
- `GET /api/obligations/:companyId/alerts` com `referenceDate` civil
  local do navegador (ano/mês/dia, sem corte UTC que desloca o dia) e
  `windowDays=30` explícito — nenhum padrão escondido no servidor.
- Título, data (DD/MM/AAAA por partes, sem fuso) e nível escapados via
  `esc()`; dias de atraso/restantes vêm de `daysUntilDue` do endpoint,
  sem regra/prazo inventado na UI.
- Estados: vazio ("Nenhum alerta nos próximos 30 dias"), erro isolado
  no card (não apaga o painel) e 401 volta ao login como o resto.

## Fora de escopo / gate V-01..V-06
Envio de alertas (plano puro: spec 136), seleção de janela/empresa
além da primeira e uso por terceiros seguem fatia própria + sign-off.

## Verification
`tests/obligationAlertsUi.test.ts` G1–G3: sintaxe do script inline do
painel, URL/referência/janela explícitas, escape + vazio/erro.
Integração HTTP com banco segue pendente (pula sem Postgres).
