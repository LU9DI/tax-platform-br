# 149 — Plano de saúde da outbox de alertas (módulo puro)

## Status
Implementado 2026-12-11, branch `feat/saude-outbox-149` sobre
`8ef23f1` (spec 148). Item 3 de "Próximas evoluções" do
`docs/SPEC_KIT.md`. `src/domain/planoSaudeOutboxAlertas.ts` +
golden `tests/planoSaudeOutboxAlertas.test.ts`. Sem endpoint/UI/
migration/envio; sem Render/pagar/push/PR/merge.

## Contrato
- Entrada exata sem chave extra/ausente/padrão: `entries` (até 1.000,
  chave única, consistência da 144), `existingClaims` (até 1.000, chave
  única, `expiresAtIso > claimedAtIso`) e `nowIso` (ISO UTC estrito,
  módulo não lê relógio).
- Classifica cada entrada na ordem declarada: pronta (vencida sem lease
  ativo), bloqueada (vencida com lease ativo), aguardando
  (`retry_scheduled` futura) ou final (`sent`/`dead`). Fronteiras
  inclusivas iguais às 144–148: retry em `now` está vencida, lease
  expirando em `now` está expirado.
- Claims resumidos com a precedência da 148 (órfão > final > expirado;
  resto ativo), com `orphanClaimKeys` na ordem dos claims.
- `nextWakeAtIso`: `now` se há pronta; senão o menor instante futuro
  entre a próxima retentativa e o fim do lease que bloqueia; `null`
  quando nada aguarda. Entrada nunca mutada; tudo validado antes de
  qualquer classificação.

## Fora de escopo / gate V-01..V-06
Nenhuma persistência, lock real, envio, provedor ou métrica externa.
Persistir claim/conclusão/varredura de forma atômica, despachar e
auth/isolamento por empresa exigem fatia própria + sign-off (gate).

## Verification
Golden G1–G5 sintéticos: classificação completa, próximo despertar,
fronteiras inclusivas, órfão/final/vazio/não-mutação, malformados.
Suíte completa: 1.276 testes na execução (1.266 únicos), 1.260 pass,
0 fail, 16 skip; `tsc --noEmit` strict OK.
