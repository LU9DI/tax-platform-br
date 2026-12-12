# 145 — Plano de claim (lease) da outbox de alertas (módulo puro)

## Status
Implementado 2026-12-11, branch `feat/claim-alertas-145` sobre
`e4378a5` (spec 144). Item 3 de "Próximas evoluções" do
`docs/SPEC_KIT.md` (fatia de claim; persistência/envio são fatias
próprias). `src/domain/planoClaimAlertas.ts` + golden
`tests/planoClaimAlertas.test.ts`. Sem endpoint/UI/migration/envio;
sem Render/pagar/push/PR/merge.

## Contrato
- Entrada exata sem chave extra/ausente/padrão: `selected` (lote
  vencido da spec 144, até 100, `dispatchKey` única, só
  `queued`/`retry_scheduled` — final lança), `existingClaims` (até
  1.000, chave única e dentro do lote — fora do lote lança, sem
  ignorar em silêncio), `workerId` declarado, `nowIso` declarado
  (ISO UTC estrito `...Z`, data inexistente rejeitada; módulo não lê
  relógio) e `leaseSeconds` 10–3600.
- Claim existente exige `expiresAtIso > claimedAtIso`. Decisão por
  entrada, na ordem de `selected`: sem claim reivindica; lease
  expirado (`expiresAtIso <= nowIso`, fronteira inclusive) reclama
  (`reclaimedExpired`); lease ativo pula (`skippedActiveKeys`),
  inclusive do próprio worker (renovação é fatia própria) — é a
  barreira pura contra duplo despacho concorrente.
- Saída: `claims` novos (`claimedAtIso = nowIso` canônico,
  `expiresAtIso = now + leaseSeconds`) e `counts`
  (`selected`/`claimed`/`reclaimedExpired`/`skippedActive`).
  Entrada nunca mutada.

## Fora de escopo / gate V-01..V-06
Nenhum envio, provedor, persistência ou lock real. Persistir o claim
de forma atômica (ex.: `UPDATE ... WHERE lease expirado`), despachar,
isolamento/auth por empresa e uso por terceiros exigem fatia própria
+ sign-off (gate).

## Verification
Golden G1–G5 sintéticos: livre/expirado/ativo, fronteira e lease
próprio, ordem determinística, vazio/não-mutação, malformados.
