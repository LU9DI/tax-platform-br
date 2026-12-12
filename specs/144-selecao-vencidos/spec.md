# 144 — Seleção de vencidos da outbox de alertas (módulo puro)

## Status
Implementado 2026-12-11, branch `feat/selecao-vencidos-144` sobre
`b4a19b1` (spec 143). Item 3 de "Próximas evoluções" do
`docs/SPEC_KIT.md` (fatia de seleção do lote; envio/persistência são
fatias próprias). `src/domain/selecaoVencidosAlertas.ts` + golden
`tests/selecaoVencidosAlertas.test.ts`. Sem endpoint/UI/migration/
envio; sem Render/pagar/push/PR/merge.

## Contrato
- Entrada exata sem chave extra/ausente/padrão: `entries` (até 1.000,
  `dispatchKey` única — duplicata lança, sem colapsar em silêncio),
  `nowIso` declarado (ISO UTC estrito `...Z`, data inexistente
  rejeitada por roundtrip; módulo não lê relógio) e `limit` 1–100.
- Cada entrada exata: `dispatchKey`/`channel`/`status`
  (`queued`/`retry_scheduled`/`sent`/`dead`, specs 142/143)/`attempt`/
  `nextAttemptAtIso`, com consistência exigida: `queued` = attempt 0 e
  instante `null`; `retry_scheduled` = attempt 1–9 e instante válido;
  final (`sent`/`dead`) = attempt 1–10 e instante `null`.
- Vencida: toda `queued` e `retry_scheduled` com
  `nextAttemptAtIso <= nowIso`. Ordem determinística independente da
  entrada: retentativas vencidas primeiro (mais antiga antes), depois
  `queued`, desempate por `dispatchKey`. Saída: `selected` (cópias, até
  `limit`) e `counts` (`total`/`due`/`selected`/`deferredDue`/`future`/
  `final`). Entrada nunca mutada.

## Fora de escopo / gate V-01..V-06
Nenhum envio, provedor, persistência, claim/lock concorrente ou
preferência persistida. Persistir claim/despachar, isolamento/auth por
empresa e uso por terceiros exigem fatia própria + sign-off (gate).

## Verification
Golden G1–G5 sintéticos: ordem/contagens, limite/deferredDue,
determinismo, vazio/não-mutação, malformados.
