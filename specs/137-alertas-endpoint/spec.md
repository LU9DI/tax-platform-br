# 137 — Endpoint de alertas de obrigações (leitura)

## Status
Implementado 2026-12-11, branch `feat/alertas-endpoint-137` sobre
`da158a5` (spec 136). Item 3 de "Próximas evoluções" do
`docs/SPEC_KIT.md`: liga o módulo puro da spec 135 às obrigações
persistidas. Sem envio/UI/migration; sem Render/pagar/push/PR/merge.

## Contrato
- `GET /api/obligations/:companyId/alerts?referenceDate=YYYY-MM-DD&windowDays=0..365`
  com `requireAuth` e isolamento: empresa só é lida se pertencer ao
  usuário autenticado (`tax_companies.user_id`), senão 404 (sem vazar
  existência de empresa alheia).
- Query exata, sem padrão: `referenceDate` civil válida e `windowDays`
  inteiro 0..365 são obrigatórios; ausente/extra/malformado = 400.
  Nenhum "hoje" implícito nem janela presumida.
- Linhas de `tax_obligations` da empresa (teto 10.000; acima = 413),
  `due_date` via `to_char` (sem deslocamento de fuso), status
  `done`→`concluida`, `pending|overdue`→`pendente`; status gravado
  desconhecido falha fechado (500, sem correção silenciosa).
- Resposta é a saída determinística da spec 135 (alerts/counts/
  nextDueDate). Erros estruturados, sem stack/dado pessoal.

## Fora de escopo / gate V-01..V-06
Envio de notificação (plano puro: spec 136), UI, preferências e uso
por terceiros seguem fatia própria + sign-off de contador.

## Verification
Golden G1–G4 do serviço (`tests/obligationAlertsService.test.ts`):
mapeamento/classificação, query malformada, status inválido, vazio.
Auth/isolamento reutilizam o padrão das rotas existentes; teste de
integração HTTP com banco segue pendente (suíte de integração pula
sem Postgres).
