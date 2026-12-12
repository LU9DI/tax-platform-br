# 136 — Plano de notificação de alertas (módulo puro)

## Status
Implementado 2026-12-11, branch `feat/plano-notificacao-136` sobre
`bdfdb38` (spec 135). Item 3 de "Próximas evoluções" do
`docs/SPEC_KIT.md` (fatia pura; envio/UI são fatia própria).
`src/domain/planoNotificacaoAlertas.ts` + golden
`tests/planoNotificacaoAlertas.test.ts`. Sem endpoint/UI/migration/envio;
sem Render/pagar/push/PR/merge.

## Contrato
- Entrada exata sem chave extra/ausente/padrão: `alerts` (saída da
  spec 135: `id`/`title`/`dueDate` civil válida/`level`
  `vencida|hoje|proxima`), `channels` (`email`/`push`/`inApp`
  booleanos declarados), `alreadyNotifiedKeys`.
- Chave de idempotência estável por obrigação|nível|vencimento|canal
  (componentes escapados): já notificado suprime só aquela notificação;
  mesmo `id` com nível/vencimento distintos é escalada e notifica de
  novo. Alerta exato repetido colapsa (`suppressedDuplicates`).
- Saída determinística (nível, vencimento, título, id, canal),
  `countsByChannel` e supressões em unidades de notificação; tetos
  10.000 alertas / 100.000 chaves; entrada nunca mutada. Nenhum canal
  habilitado = plano vazio, sem erro.

## Fora de escopo / gate V-01..V-06
Nenhum envio (e-mail/push), destinatário, preferência persistida,
horário/silêncio, prazo ou regra fiscal é calculado ou inferido.
Envio, isolamento/auth por empresa e uso por terceiros exigem fatia
própria + sign-off (gate).

## Verification
Golden G1–G5 sintéticos: expansão/ordem, idempotência/escalada,
duplicata/determinismo, vazio/sem canal, malformados.
