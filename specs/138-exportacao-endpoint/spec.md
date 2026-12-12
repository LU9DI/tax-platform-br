# 138 — Endpoint de exportação CSV para contador

## Status
Implementado 2026-12-11, branch `feat/exportacao-endpoint-138` sobre
`5a4a2a5` (spec 137). Item 2 de "Próximas evoluções" do
`docs/SPEC_KIT.md`: liga o módulo puro da spec 134 a HTTP.
Sem UI/migration; sem Render/pagar/push/PR/merge.

## Contrato
- `POST /api/companies/:id/accountant-export` com `requireAuth` e
  isolamento: só exporta para empresa do usuário autenticado
  (`tax_companies.user_id`), senão 404 (sem vazar empresa alheia).
- Não há tabela de lançamentos: os lançamentos vêm **declarados no
  corpo** pelo chamador. Nenhum sinal/classificação é inferido de
  `tax_revenues`/`tax_payments`.
- Corpo exato, sem padrão: `entries`, `delimiter`,
  `decimalSeparator`, `lineEnding`, `includeTotals` (spec 134).
  `amountCents` é string inteira de centavos (JSON não tem bigint),
  convertida exata sem float; número/float/notação científica = 400.
  Ausente/extra/malformado = 400 estruturado, sem stack/dado pessoal.
- Resposta `text/csv` como download (`exportacao-contador.csv`), com
  `X-Export-Entry-Count` e `X-Export-Neutralized-Fields` (anti-injeção
  de fórmula da spec 134). Sem mutação de estado (sem idempotência).

## Fora de escopo / gate V-01..V-06
UI, layout aceito pelo contador/ERP destino, fonte persistida de
lançamentos e uso por terceiros seguem fatia própria + sign-off.

## Verification
Golden G1–G4 do serviço (`tests/accountantExportService.test.ts`):
formato/totais, corpo exato, `amountCents` estrito, vazio/anti-injeção.
Auth/isolamento reutilizam o padrão das rotas existentes; teste de
integração HTTP com banco segue pendente (pula sem Postgres).
