# 148 — Plano de varredura de claims da outbox (módulo puro)

## Status
Implementado 2026-12-11, branch `feat/varredura-outbox-148` sobre
`289faea` (spec 147). Item 3 de "Próximas evoluções" do
`docs/SPEC_KIT.md`. `src/domain/planoVarreduraOutboxAlertas.ts` +
golden `tests/planoVarreduraOutboxAlertas.test.ts`. Sem endpoint/UI/
migration/envio; sem Render/pagar/push/PR/merge.

## Contrato
- Entrada exata sem chave extra/ausente/padrão: `entries` (até 1.000,
  chave única, consistência da 144), `existingClaims` (até 1.000, chave
  única, `expiresAtIso > claimedAtIso`) e `nowIso` (ISO UTC estrito,
  módulo não lê relógio).
- Remove claim com precedência determinística: órfão (sem entrada) >
  entrada final (`sent`/`dead`) > lease expirado (fronteira inclusive,
  igual à 145–147). Lease ativo sobre entrada pendente é sempre mantido,
  seja de quem for — é ele que impede duplo despacho.
- Não apaga entrada: sem carimbo de conclusão não há retenção segura.
  Saída na ordem dos claims, com `counts`; entrada nunca mutada; tudo
  validado antes de qualquer decisão.

## Fora de escopo / gate V-01..V-06
Nenhuma persistência, lock real, envio ou provedor. Persistir a
varredura de forma atômica, despachar e auth/isolamento por empresa
exigem fatia própria + sign-off (gate).

## Verification
Golden G1–G5 sintéticos: manter ativo/remover expirado, órfão/final,
fronteira inclusive, vazio/ordem/não-mutação, malformados. Suíte
completa: 1.271 testes na execução (1.261 únicos), 1.255 pass, 0 fail,
16 skip; `tsc --noEmit` strict OK.
