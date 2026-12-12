# 140 — UI de exportação CSV para contador

## Status
Implementado 2026-12-11, branch `feat/exportacao-ui-140` sobre `1f7073e`
(spec 139). Item 2 de "Próximas evoluções" do `docs/SPEC_KIT.md`:
liga o endpoint da spec 138 ao painel. Sem migration;
sem Render/pagar/push/PR/merge.

## Contrato
- Card "Exportação para contador" no painel da primeira empresa:
  lançamentos **declarados** pelo usuário, um por linha
  `data | descrição | categoria | documento | centavos`.
  Nada é inferido de receitas/pagamentos (spec 138).
- Competência é o mês da data declarada (`AAAA-MM`, exigência da
  spec 134 de mesmo mês); `amountCents` viaja como string inteira
  validada por regex, sem `Number`/float. Linha malformada ou vazia
  é recusada na UI com o número da linha, sem chamar o endpoint.
- Formato explícito e escolhido: separador de colunas (`;`/`,`),
  decimal (`,`/`.`), quebra de linha (CRLF/LF) e totais sim/não;
  vírgula nos dois papéis é recusada na UI (e no servidor, spec 134).
- `POST /api/companies/:id/accountant-export` autenticado; download
  `exportacao-contador.csv` via blob, com contagem de lançamentos e
  campos neutralizados (headers da spec 138) exibidos no card.
  Erro fica isolado no card; 401 volta ao login como o resto.

## Fora de escopo / gate V-01..V-06
Fonte persistida de lançamentos, seleção de empresa além da primeira,
layout aceito pelo contador/ERP e uso por terceiros seguem fatia
própria + sign-off. Descrição/categoria/documento não podem conter `|`.

## Verification
`tests/accountantExportUi.test.ts` G1–G3: sintaxe do script inline,
parse estrito de centavos/competência, formato explícito + download
com headers/erro isolado. Integração HTTP com banco segue pendente
(pula sem Postgres).
