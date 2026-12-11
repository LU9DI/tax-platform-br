# 056 — Mecânica pura do índice de Hoover exato (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/hoover.ts` + golden `tests/hoover.test.ts`, branch própria
sobre `b3d77c5`, sem empilhar specs 016–055 (branches paralelas).
Títulos de PRs abertos não conferidos (`gh` sem auth, como 024–055).

**Só estatística descritiva, não regra.** Nenhum valor legal hardcoded.
Série não-negativa, S=Σx, média μ=S/n:
H = Σ|xi−μ|/(2S) = Σ|n·xi−S|/(2n·S) ∈ [0,(n−1)/n], racional exato;
fração da soma a redistribuir para igualdade perfeita (excesso acima
da média = H·S). População, janela, escala e arredondamento oficiais:
gate. Difere de Gini (055): aqui desvio absoluto da média, não
diferenças pareadas/ranks — H ≤ G em geral, leitura direta de
redistribuição.

## Contrato
- Entrada exata `{ valuesCents, scaleDigits, rounding }`, sem chave
  extra/ausente/padrão; `scaleDigits` inteiro 0..18.
- Série de 1..1.000 `bigint` não-negativos, teto 256 bits;
  duplicados/zeros contam; entrada nunca mutada (ordenação sobre
  cópia). Soma zero lança `RangeError` (indefinido); negativo lança
  `RangeError` (fora do domínio clássico).
- Saída auditável: Hoover escalado, `isExactScaled`, racional
  reduzido, Σ|xi−μ| e excesso reduzidos, média reduzida, soma,
  Σ|n·xi−S|, contagens acima/abaixo/na média, série ordenada,
  min/max, contagem. Arredondamento: truncate/floor→baixo,
  ceil→cima, half-up empate p/ cima, half-even empate par.
- Malformado lança `TypeError`/`RangeError`; nada corrigido/saturado.

## Fora de escopo
Endpoint, migration, UI, integração; Hoover ponderado, com valores
negativos ou por grupos são fatias próprias.

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 população/janela/exclusões;
V-03 escala/arredondamento oficiais; V-04 tetos no fluxo real;
V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1–G9 sintéticos. `npm run check`/`npm test` quando houver
`package-lock`/dependências (AGENTS.md).
