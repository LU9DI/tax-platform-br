# 059 — Mecânica pura da razão topo/base parametrizada (tipo Palma, módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/topBottomRatio.ts` + golden
`tests/topBottomRatio.test.ts`, branch própria sobre `b3d77c5`,
sem empilhar specs 016–058 (branches paralelas).
Títulos de PRs abertos não conferidos (`gh` sem auth, como 024–058).

**Só estatística descritiva, não regra.** Nenhum percentil (ex.:
topo 10%/base 40% do Palma clássico) nem limiar hardcoded:
`topCount`/`bottomCount` são parametrizados obrigatórios.
Série não-negativa, grupos disjuntos
(`topCount+bottomCount<=n`), soma da base >0:
R = (soma dos maiores)/(soma dos menores), racional exato,
R >= topCount/bottomCount (média do topo >= média da base);
R pode ser <1 quando a base tem mais elementos. Participações
topo/meio/base no total são auditáveis e somam 1. População,
janela, contagens, escala e arredondamento oficiais: gate.
Difere de CRk (058): aqui razão entre dois grupos, não
participação no total; de Gini/Hoover/HHI (055–057): sem
curva/quadrados, só somas dos extremos.

## Contrato
- Entrada exata `{ valuesCents, topCount, bottomCount, scaleDigits, rounding }`,
  sem chave extra/ausente/padrão; contagens inteiras >=1 e
  disjuntas, `scaleDigits` 0..18.
- Série de 2..1.000 `bigint` não-negativos, teto 256 bits;
  duplicados/zeros contam; entrada nunca mutada (ordenação sobre
  cópia). Soma da base zero lança `RangeError` (indefinido);
  negativo lança `RangeError` (fora do domínio); sobreposição
  de grupos lança `RangeError`.
- Saída auditável: R escalado, `isExactScaled`, racional reduzido
  de R e das participações topo/meio/base, somas topo/meio/base/
  total, valores dos três grupos e ordenados, cortes, média
  reduzida, min/max, contagens. Arredondamento: truncate/floor→
  baixo, ceil→cima, half-up empate p/ cima, half-even empate par.
- Malformado lança `TypeError`/`RangeError`; nada corrigido/saturado.

## Fora de escopo
Endpoint, migration, UI, integração; percentis oficiais,
ponderação, grupos por faixa e limiares de classificação são
fatias próprias (gate).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 população/janela/exclusões;
V-03 contagens/escala/arredondamento oficiais; V-04 tetos no
fluxo real; V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1–G9 sintéticos. `npm run check`/`npm test` quando houver
`package-lock`/dependências (AGENTS.md).
