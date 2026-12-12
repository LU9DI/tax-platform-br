# 141 — Mensagem de alerta de obrigação (módulo puro)

## Status
Implementado 2026-12-11, branch `feat/mensagem-alerta-141` sobre
`78e4b90` (spec 140). Item 3 de "Próximas evoluções" do
`docs/SPEC_KIT.md` (fatia de renderização; envio é fatia própria).
`src/domain/mensagemAlertaObrigacao.ts` + golden
`tests/mensagemAlertaObrigacao.test.ts`. Sem endpoint/UI/migration/envio;
sem Render/pagar/push/PR/merge.

## Contrato
- Entrada exata sem chave extra/ausente/padrão: `notifications` (saída
  da spec 136). Cada `dedupeKey` é conferida contra a recomputada de
  obrigação|nível|vencimento|canal — chave adulterada é recusada.
- Saída na mesma ordem determinística da entrada: `dedupeKey`, `channel`,
  `subject` e `body` em texto puro (sem HTML), título literal (controle/
  quebra de linha recusados, sem injeção de cabeçalho), vencimento civil
  `DD/MM/AAAA` sem `Date`/fuso. Nível vira rótulo fixo
  (vencida/vence hoje/vence em breve); nada de prazo, valor ou regra
  fiscal é calculado ou inferido.
- Notificação exata repetida colapsa (`suppressedDuplicates`); mesma
  chave com título distinto é conflito e lança. Teto 30.000 mensagens
  (10.000 alertas × 3 canais da spec 136); entrada nunca mutada.

## Fora de escopo / gate V-01..V-06
Nenhum envio (e-mail/push/in-app), destinatário, provedor, preferência
persistida, horário/silêncio ou retentativa. Despacho, isolamento/auth
por empresa e uso por terceiros exigem fatia própria + sign-off (gate).

## Verification
Golden G1–G5 sintéticos: assunto/corpo por nível, hoje/caracteres
especiais, duplicata/conflito, vazio/sem mutação, malformados.
