# 147 — Plano de conclusão de despacho da outbox (módulo puro)

## Status
Implementado 2026-12-11, branch `feat/conclusao-despacho-147` sobre
`6c3030d` (spec 146). Item 3 de "Próximas evoluções" do
`docs/SPEC_KIT.md` (fecha o ciclo outbox 142–146).
`src/domain/planoConclusaoDespachoAlertas.ts` + golden
`tests/planoConclusaoDespachoAlertas.test.ts`. Sem endpoint/UI/migration/
envio; sem Render/pagar/push/PR/merge.

## Contrato
- Entrada exata sem chave extra/ausente/padrão: `completions` (até 100,
  chave única; `entry`/`outcome`/`attempt` da 143), `existingClaims`
  (até 1.000, chave única, `expiresAtIso > claimedAtIso`), `workerId`,
  `nowIso` (ISO UTC estrito, módulo não lê relógio) e `policy` da 143.
- Só o dono de lease ativo (`expiresAtIso > nowIso`) conclui: aplica a
  transição da 143 (sent/retry com backoff/dead) e libera o claim junto
  (`releasedKeys`, atômico na persistência futura). Sem claim pula
  `not_held`, outro dono `not_owner`, expirado (fronteira inclusive,
  igual à 145/146) `expired` — worker zumbi nunca sobrescreve quem
  reclamou. Retry concluído libera o claim; volta só via 144 + 145.
- Todas as conclusões são validadas antes de qualquer skip (malformado
  nunca some em silêncio). Saída na ordem de `completions`, com
  `counts`; entrada nunca mutada.

## Fora de escopo / gate V-01..V-06
Nenhuma persistência, lock real, envio ou provedor. Persistir
claim/conclusão/liberação de forma atômica, despachar e
auth/isolamento por empresa exigem fatia própria + sign-off (gate).

## Verification
Golden G1–G5 sintéticos: sent+liberação, retry/dead, pulos zumbi,
vazio/ordem/não-mutação, malformados. Suíte completa:
1.266 testes na execução (1.256 únicos), 1.250 pass, 0 fail, 16 skip;
`tsc --noEmit` strict OK.
