# 135 — Alertas de obrigações (módulo puro)

## Status
Implementado 2026-12-11, branch `feat/alertas-obrigacoes-135` sobre
`578f444` (spec 134). Item 3 de "Próximas evoluções" do
`docs/SPEC_KIT.md` (fatia pura; envio/UI são fatia própria).
`src/domain/alertasObrigacoes.ts` + golden
`tests/alertasObrigacoes.test.ts`. Sem endpoint/UI/migration/envio;
sem Render/pagar/push/PR/merge.

## Contrato
- Entrada exata sem chave extra/ausente/padrão: `obligations`,
  `referenceDate` (YYYY-MM-DD civil válida, spec 029 — sem "hoje"
  implícito), `alertWindowDays` inteiro 0..365.
- Obrigação exata: `id`/`title` não vazios sem espaço nas pontas nem
  controle, `dueDate` civil válida **informada pelo chamador**
  (calendário/regras versionadas), `status` `pendente|concluida`.
  `id` duplicado lança; teto 10.000; entrada nunca mutada.
- Classificação determinística por dias civis exatos até o vencimento:
  pendente vencida (<0), hoje (=0), próxima (1..janela), futura
  (>janela); concluída nunca alerta. Saída: alertas
  (vencida/hoje/próxima) ordenados por nível/vencimento/título/id,
  contagens por nível e `nextDueDate` (menor vencimento pendente
  ≥ referência, ou `null`).

## Fora de escopo / gate V-01..V-06
Nenhum prazo legal, feriado, prorrogação, multa ou regra fiscal é
calculado ou inferido — o vencimento entra pronto. Envio
(e-mail/push), preferências por empresa, isolamento/auth e uso por
terceiros exigem fatia própria + sign-off (gate).

## Verification
Golden G1–G5 sintéticos: níveis/contagens, determinismo sem mutação,
janela zero/vazio, concluída não alerta, malformados.
