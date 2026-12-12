# 146 — Plano de renovação/liberação de claim da outbox (módulo puro)

## Status
Implementado 2026-12-11, branch `feat/renovacao-claim-146` sobre
`ff0f406` (spec 145). Item 3 de "Próximas evoluções" do
`docs/SPEC_KIT.md` (fatia de renovação citada na 145).
`src/domain/planoRenovacaoClaimAlertas.ts` + golden
`tests/planoRenovacaoClaimAlertas.test.ts`. Sem endpoint/UI/migration/
envio; sem Render/pagar/push/PR/merge.

## Contrato
- Entrada exata sem chave extra/ausente/padrão: `requests` (até 100,
  chave única, `action` `renew`|`release`), `existingClaims` (até
  1.000, chave única, `expiresAtIso > claimedAtIso`), `workerId`,
  `nowIso` (ISO UTC estrito, módulo não lê relógio) e `leaseSeconds`
  10–3600 declarados.
- Só o dono de lease ativo (`expiresAtIso > nowIso`) renova/libera.
  Sem claim pula `not_held`, outro dono `not_owner`, expirado
  (fronteira inclusive, igual à 145) `expired` — expirado deve ser
  reclamado via 145, nunca renovado (anti-zumbi/anti-atropelo).
- Renovação preserva `claimedAtIso` e nunca encurta:
  `expiresAtIso = max(vigente, now + leaseSeconds)`. Saída na ordem
  de `requests`, com `counts`; entrada nunca mutada.

## Fora de escopo / gate V-01..V-06
Nenhuma persistência, lock real, envio ou provedor. Persistir
claim/renovação/liberação de forma atômica, despachar e
auth/isolamento por empresa exigem fatia própria + sign-off (gate).

## Verification
Golden G1–G5 sintéticos: renovar/liberar, não-encurtar, pulos com
motivo, vazio/ordem/não-mutação, malformados. Suíte completa:
1.261 testes na execução (1.251 únicos), 1.245 pass, 0 fail, 16 skip;
`tsc --noEmit` strict OK.
