# Automação Total — mapa atual vs alvo e fatia do calendário de obrigações

## Status
Mapa verificado em `origin/main` (`b3d77c5`, 2026-12-11) e primeira fatia
implementada neste PR: varredura automática do calendário de obrigações
(geração MEI sem clique, transição para vencida e alertas deduplicados).
Sem merge/deploy neste PR; Render não é tocado.

Meta do produto (Lucas): plataforma muito forte para IR, MEI e afins,
4,5/5 antes de religar o Render, com "tudo automatizado" — nenhum passo
manual no fluxo principal; humano só aprova exceção.

## Mapa: automação atual vs alvo

| Frente | Hoje (verificado) | Alvo | Lacuna |
|---|---|---|---|
| Aquisição (marketing) | Madura: cron diário GitHub Actions + OIDC, lock consultivo, idempotência por chave, retry limitado (3) com `retry_exhausted`, supressão/cooldown (`src/routes/acquisitionAutomationRoutes.ts`, `.github/workflows/acquisition.yml`). PR #38 endurece a borda cron/OIDC; PR #39, outbound. Não duplicar. | Manter | — |
| Ingestão de dados/documentos | Manual: documento fiscal, receita e pagamento só entram por POST autenticado (`fiscalDocumentRoutes`, `revenueRoutes`, `paymentRoutes`). Sem importação agendada, sem coleta em fonte externa. | Ingestão automática (upload em lote, e-mail, integrações) com dedupe e fila de exceções | Alta |
| Cálculo | Sob demanda por POST (`taxRoutes`), com auditoria e idempotência de cálculo. Nada recalcula sozinho quando receita/documento muda. | Recálculo automático orientado a evento (documento/receita → cálculo → guia) | Alta |
| Calendário de obrigações | Geração MEI só manual (`POST /api/obligations/:companyId/generate-mei`); status nunca vira `overdue` sozinho (a geração insere `pending` mesmo com vencimento passado); nenhum alerta é gerado. | Calendário gerado e mantido automaticamente, com alertas | **Fatia deste PR** |
| Declarações/guias | Inexistente: nenhuma preparação automática de DAS/guia/declaração a partir dos dados. | Preparação automática com aprovação humana da exceção | Alta |
| Conciliação | Semi-manual: `POST /:companyId/reconcile-revenue` soma documentos classificados quando alguém chama; sem agendamento nem fila de divergências. | Conciliação automática periódica + fila de exceções | Média |
| Jobs/cron/retry/DLQ | Só aquisição tem retry/dead-letter (eventos). Domínio fiscal não tem job, retry nem fila de falhas. | Executor de jobs idempotente com retry, backoff e dead-letter para o domínio fiscal | Alta |
| Notificações | Tabela e UI existem (`user_notifications`, `platformRoutes`), mas nada do domínio fiscal notifica; sem dedupe (rodar 2x duplicaria). | Alertas automáticos deduplicados por evento | **Fatia deste PR** (dedupe + alertas de obrigação) |
| Observabilidade | `/api/health`, `/api/metrics`, `audit_log`, atividade do usuário. Sem métrica/alerta de job fiscal. | Logs estruturados por varredura + contadores | Parcial neste PR (log JSON da varredura) |
| Recuperação automática | Aquisição recupera falhas no cron. Fiscal: nenhuma. | Varreduras idempotentes que se autocorrigem na próxima execução | **Fatia deste PR** (reexecução não duplica e completa o que faltou) |

## Fatia implementada (maior valor / menor risco)

Varredura automática de obrigações (`src/services/obligationAutomationService.ts`):

1. **Calendário MEI sem clique** — para cada empresa `regime='mei'`, garante
   as obrigações do ano corrente e do anterior (recuperação de virada de ano
   e de primeira execução), reusando exatamente os códigos/prazos já
   existentes na rota manual: `DAS-MEI-AAAA-MM` com vencimento dia 20 do mês
   seguinte e `DASN-SIMEI` em 31/05 do ano seguinte. Nenhuma regra fiscal
   nova é inventada; a verificação desses prazos contra fonte oficial segue
   pendente na frente de regras (o repo ainda não cita a fonte no código).
   Quando `opened_at` é conhecido, meses anteriores à abertura são pulados.
2. **Vencimento automático** — `pending` com `due_date < hoje`
   (America/Sao_Paulo) vira `overdue`, em qualquer regime; `done` nunca é
   tocado. A rota manual `generate-mei` também passa a inserir o status
   derivado da data (antes inseria `pending` para vencimento passado).
3. **Alertas automáticos deduplicados** — obrigações `pending`/`overdue`
   vencendo em até 30 dias geram notificação ao dono nos marcos
   30/7/1/0 dias e vencida (vencida repete no máximo 1x por semana ISO).
   Dedupe por `(user_id, dedupe_key)` com índice único parcial
   (migration `20261211_113_obligation_alert_dedupe.sql`): rodar a
   varredura 2x não duplica obrigação nem alerta.
4. **Execução automática** — scheduler em processo no `server.ts`:
   primeira varredura 1 min após subir e depois a cada 24 h, com lock
   consultivo do Postgres (instâncias concorrentes não duplicam) e
   kill-switch `OBLIGATION_AUTOMATION_DISABLED=1`. Sem novo scheduler pago
   e sem nova superfície de autenticação de cron (a borda OIDC é do PR #38).
5. **Reprocessamento/exceção** — `POST /api/obligations/automation/run`
   (autenticado, escopo do próprio usuário) força a varredura e devolve
   contadores e falhas por empresa; falha de uma empresa não bloqueia as
   demais e a próxima execução completa o que faltou (idempotente).

Limites: lote de empresas e de alertas por execução são limitados
(500/1000, teto 1000); erros por item são coletados em `failures`, nunca
engolidos silenciosamente no resultado.

## Fora de escopo deste PR
- Ingestão automática de documentos/receitas e integrações externas.
- Pipeline documento → cálculo → guia e preparação de declarações.
- Calendários de outros regimes (Simples/IRPF) — exigem prazos com fonte
  oficial verificada antes de automatizar.
- Envio externo de alertas (e-mail/WhatsApp): alerta é notificação interna.
- Executor genérico de jobs/DLQ do domínio fiscal (a varredura é o primeiro
  job; generalizar depois com o mesmo padrão de idempotência).
- Merge, deploy ou qualquer mudança no Render.

## Verificação
`npm run check` e `npm test`, incluindo `tests/obligationAutomation.test.ts`:
planejador (códigos/prazos/status/abertura), marcos de alerta, varredura
rodada 2x sem duplicar, falha injetada numa empresa com recuperação na
reexecução, e teste de integração com Postgres real (gate
`TAX_TEST_DATABASE_URL`, roda no CI após as migrations).
