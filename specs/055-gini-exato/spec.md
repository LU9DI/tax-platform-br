# 055 — Mecânica pura do índice de Gini exato (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/gini.ts` + golden `tests/gini.test.ts`, branch própria
sobre `b3d77c5`, sem empilhar specs 016–054 (branches paralelas).
Títulos de PRs abertos não conferidos (`gh` sem auth, como 024–054).

**Só estatística descritiva, não regra.** Nenhum valor legal hardcoded.
Série não-negativa ordenada x_(1)≤…≤x_(n):
G = (2·Σ i·x_(i) − (n+1)·Σx)/(n·Σx) ∈ [0,(n−1)/n], racional exato,
equivalente a ΣΣ|xi−xj|/(2n·Σx). Correção amostral
`kind="sample"`: G* = n/(n−1)·G ∈ [0,1]. População, janela, tipo,
escala e arredondamento oficiais: gate. Difere de CV (052) e das
correlações (046–051): aqui desigualdade de uma só série não-negativa.

## Contrato
- Entrada exata `{ valuesCents, kind, scaleDigits, rounding }`, sem
  chave extra/ausente/padrão; `kind` = `population|sample`,
  `scaleDigits` inteiro 0..18.
- Série de 1..1.000 `bigint` não-negativos (amostral exige ≥2),
  teto 256 bits; duplicados/zeros contam; entrada nunca mutada
  (ordenação sobre cópia). Soma zero lança `RangeError` (indefinido);
  negativo lança `RangeError` (fora do domínio clássico).
- Saída auditável: Gini escalado, `isExactScaled`, racional reduzido
  do tipo pedido e o populacional, média reduzida, soma,
  Σ i·x_(i), série ordenada, min/max, contagem. Arredondamento:
  truncate/floor→baixo, ceil→cima, half-up empate p/ cima,
  half-even empate par.
- Malformado lança `TypeError`/`RangeError`; nada corrigido/saturado.

## Fora de escopo
Endpoint, migration, UI, integração; Gini com valores negativos,
ponderado ou por grupos são fatias próprias.

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 população/janela/exclusões;
V-03 tipo/escala/arredondamento oficiais; V-04 tetos no fluxo real;
V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1–G9 sintéticos. `npm run check`/`npm test` quando houver
`package-lock`/dependências (AGENTS.md).
