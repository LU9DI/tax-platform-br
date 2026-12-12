# 142 — Plano de despacho (outbox) de alertas (módulo puro)

## Status
Implementado 2026-12-11, branch `feat/despacho-alertas-142` sobre
`0511d70` (spec 141). Item 3 de "Próximas evoluções" do
`docs/SPEC_KIT.md` (fatia de outbox; envio é fatia própria).
`src/domain/planoDespachoAlertas.ts` + golden
`tests/planoDespachoAlertas.test.ts`. Sem endpoint/UI/migration/envio;
sem Render/pagar/push/PR/merge.

## Contrato
- Entrada exata sem chave extra/ausente/padrão: `messages` (saída da
  spec 141), `recipients` declarados por canal (`email`/`push`/`inApp`,
  string ou `null` explícito) e `alreadyQueuedKeys` (dispatchKeys já
  enfileiradas, para idempotência entre execuções).
- Destinatário validado por canal, sem inferência: e-mail normalizado
  para minúsculas e com formato estrito (sem espaço/controle, um `@`,
  domínio com ponto); token push opaco sem espaço/controle; id in-app
  sem espaço/controle. Canal sem destinatário (`null`) não lança: a
  mensagem é contada em `skippedNoRecipient` e não entra na outbox.
- Saída na ordem da entrada: `dispatchKey` determinística com prefixo
  de tamanho (`142|canal|len:destinatário|len:dedupeKey`, sem colisão
  por separador), `dedupeKey`, `channel`, `recipient`, `subject`,
  `body` e `status: "queued"`. Assunto sem controle/quebra (sem injeção
  de cabeçalho); corpo em texto puro, só `\n` de controle permitido.
- Idempotência: dispatchKey já em `alreadyQueuedKeys` conta em
  `skippedAlreadyQueued`; repetição exata na mesma entrada colapsa
  (`suppressedDuplicates`); mesma dispatchKey com assunto/corpo
  distinto é conflito e lança. Teto 30.000 mensagens; entrada nunca
  mutada.

## Fora de escopo / gate V-01..V-06
Nenhum envio (e-mail/push/in-app), provedor, persistência da outbox,
retentativa/backoff, horário/silêncio ou preferência persistida.
Persistir/despachar, isolamento/auth por empresa e uso por terceiros
exigem fatia própria + sign-off (gate).

## Verification
Golden G1–G5 sintéticos: outbox por canal/chave, sem destinatário,
já enfileirada/duplicata/conflito, vazio/sem mutação, malformados.
