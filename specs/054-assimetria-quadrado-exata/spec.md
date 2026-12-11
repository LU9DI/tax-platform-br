# 054 — Mecânica pura de assimetria ao quadrado exata (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/skewnessSquared.ts` + golden
`tests/skewnessSquared.test.ts`, branch própria sobre `b3d77c5`, sem
empilhar specs 016–053 (branches paralelas). Títulos de PRs abertos
não conferidos (`gh` sem auth, como 024–053).

**Só estatística descritiva, não regra.** Nenhum valor legal hardcoded.
g1 = m3/m2^(3/2) é em geral irracional, por isso a fatia entrega o
quadrado racional exato mais o sinal: com A = n·Σx²−(Σx)² (= n²·m2) e
C = n²·Σx³−3n(Σx)(Σx²)+2(Σx)³ (= n³·m3), g1² = C²/A³ e sinal(g1) =
sinal(C). Amostral Fisher G1 = √(n(n−1))/(n−2)·g1, logo
G1² = n(n−1)/(n−2)²·g1², mesmo sinal. Amostra, janela, tipo, escala e
arredondamento oficiais: gate. Difere da curtose (053, quarto momento)
e da variância (035): aqui o terceiro momento padronizado ao quadrado.

## Contrato
- Entrada exata `{ valuesCents, kind, scaleDigits, rounding }`, sem
  chave extra/ausente/padrão; `kind` = `population|sample`,
  `scaleDigits` inteiro 0..18.
- Série de 2..1.000 `bigint` com sinal (amostral exige ≥3, denominador
  (n−2)), teto 256 bits em módulo; duplicados/zeros contam; entrada
  nunca mutada. Variância zero lança `RangeError` (indefinido).
- Saída auditável: quadrado escalado (≥0), `isExactScaled`, `sign`
  −1|0|1, racional reduzido do tipo pedido e o populacional,
  média/m2/m3 reduzidos, somas Σx..Σx³, min/max, contagem.
  Arredondamento do quadrado: truncate/floor→baixo, ceil→cima,
  half-up empate p/ cima, half-even empate par.
- Malformado lança `TypeError`/`RangeError`; nada corrigido/saturado.

## Fora de escopo
Endpoint, migration, UI, integração; raiz quadrada (g1 em si) e
intervalos são fatias próprias.

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 amostra/janela/exclusões;
V-03 tipo/escala/arredondamento oficiais; V-04 tetos no fluxo real;
V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1–G9 sintéticos. `npm run check`/`npm test` quando houver
`package-lock`/dependências (AGENTS.md).
