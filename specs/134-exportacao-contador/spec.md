# 134 — Exportação CSV para contador (módulo puro)

## Status
Implementado 2026-12-11, branch `feat/exportacao-contador-134` sobre
`08dc693` (specs 016–133 locais; PR 54 integrou 016–120 na main).
Item 2 de "Próximas evoluções" do `docs/SPEC_KIT.md`.
`src/domain/exportacaoContadorCsv.ts` + golden
`tests/exportacaoContadorCsv.test.ts`. Sem endpoint/UI/migration nesta
fatia; sem Render/pagar/push/PR/merge.

## Contrato
- Entrada exata sem chave extra/ausente/padrão: `entries`, `delimiter`
  (`,`|`;`), `decimalSeparator` (`.`|`,`), `lineEnding` (`\n`|`\r\n`),
  `includeTotals` (boolean). Vírgula como delimitador **e** decimal é
  ambígua e lança.
- Lançamento exato: `competence` YYYY-MM (spec 028), `date` civil
  válida YYYY-MM-DD (spec 029) **no mesmo mês** da competência,
  `description`/`category` não vazios, `documentRef` (pode vazio),
  `amountCents` bigint com sinal como declarado (spec 025, sem float).
  Texto sem espaço nas pontas nem caractere de controle; tetos
  10.000 lançamentos / 500 chars. Entrada nunca mutada.
- Saída determinística: ordem por data/descrição/categoria/documento/
  valor, independente da ordem de entrada. Colunas
  `competencia,data,tipo,descricao,categoria,documento,valor`;
  `tipo=lancamento`, e com `includeTotals` linhas
  `total_competencia` por competência + `total_geral`.
- Quoting CSV (delimitador/aspas, aspas dobradas) e neutralização
  anti-injeção de fórmula: campo de texto começando com
  `= + - @ | %` ganha prefixo `'` (contado em
  `neutralizedFieldCount`) para a planilha do contador não executar
  texto do usuário.
- Totais auditáveis em centavos exatos: por competência (count, total,
  positivos, negativos) e geral. Sem BOM (decisão do chamador ao
  gravar/baixar).

## Fora de escopo / gate V-01..V-06
Nenhuma classificação fiscal, alíquota ou garantia legal é inferida;
sinal/categoria são os declarados. Layout aceito pelo contador/ERP
destino, período, retenção e uso por terceiros exigem fonte/contador
(gate). Endpoint de download com isolamento por empresa é fatia
própria (auth), não esta.

## Verification
Golden G1–G5 sintéticos: formato `;`/vírgula decimal com totais,
determinismo/vazio, quoting + anti-injeção, multi-competência
máquina, malformados.
