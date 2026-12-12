# 143 — Transição de estado da outbox de alertas (módulo puro)

## Status
Implementado 2026-12-11, branch `feat/transicao-despacho-143` sobre
`2b3ce09` (spec 142). Item 3 de "Próximas evoluções" do
`docs/SPEC_KIT.md` (fatia de retentativa; envio/persistência são fatias
próprias). `src/domain/transicaoDespachoAlertas.ts` + golden
`tests/transicaoDespachoAlertas.test.ts`. Sem endpoint/UI/migration/
envio; sem Render/pagar/push/PR/merge.

## Contrato
- Entrada exata sem chave extra/ausente/padrão: `entry`
  (`dispatchKey`/`channel`/`status` da spec 142, só `queued` ou
  `retry_scheduled` — estado final não tenta de novo), `outcome`
  (`sent`/`transient_failure`/`permanent_failure`, sem texto de erro do
  provedor), `attempt` (tentativa recém-concluída, 1-based, até
  `maxAttempts`), `nowIso` declarado (ISO UTC estrito `...Z`, data
  inexistente rejeitada por roundtrip; módulo não lê relógio) e
  `policy` declarada (`maxAttempts` 1–10, `baseDelaySeconds` 1–86.400,
  `maxDelaySeconds` até 604.800 e nunca abaixo da base).
- Saída: `dispatchKey`/`channel` preservados, `status`
  (`sent`/`retry_scheduled`/`dead`), `attempt`, `delaySeconds` e
  `nextAttemptAtIso` (ambos `null` fora de reagendamento).
- `sent` encerra; `permanent_failure` morre na hora; transitória na
  última tentativa morre; senão reagenda com backoff exponencial
  determinístico sem jitter: `min(teto, base × 2^(attempt−1))`.
  Entrada nunca mutada.

## Fora de escopo / gate V-01..V-06
Nenhum envio (e-mail/push/in-app), provedor, persistência da outbox,
jitter, horário/silêncio ou preferência persistida.
Persistir/despachar, isolamento/auth por empresa e uso por terceiros
exigem fatia própria + sign-off (gate).

## Verification
Golden G1–G5 sintéticos: enviada, backoff/teto, permanente/última
tentativa, não-mutação/milissegundos, malformados.
