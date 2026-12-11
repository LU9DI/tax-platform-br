# 046 — Mecânica pura de correlação de Pearson exata (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/pearsonCorrelation.ts` + golden
`tests/pearsonCorrelation.test.ts`, branch própria sobre `b3d77c5`,
sem empilhar specs 016–045 (branches paralelas). Compõe covariância
(036) e desvio-padrão (045) sem depender deles. Títulos de PRs
abertos não conferidos (`gh` sem auth, como 024–045).

**Só estatística descritiva, não regra.** Nenhum valor legal hardcoded.
Amostra, janela, pareamento, escala e arredondamento oficiais: gate.

## Contrato
- Entrada exata `{ xValuesCents, yValuesCents, scaleDigits, rounding }`,
  sem chave extra/ausente/padrão; `scaleDigits` inteiro 0..18.
- Séries pareadas mesmo tamanho, 2..1.000 `bigint` com sinal, teto
  256 bits em módulo; duplicados contam; entradas nunca mutadas.
- Mecânica: r=A/√(Bx·By), A=nΣxy−ΣxΣy, Bx=nΣx²−(Σx)², By idem, sem
  float; r² racional reduzido exato; r·10^scaleDigits por Newton
  inteiro (piso) e comparação exata 4p × q(2k+1)² contra o meio.
  Série constante (Bx ou By = 0) lança `RangeError` (indefinido).
- Saída auditável: r escalado com sinal, `isExactScaled`, r² reduzido,
  sinal, termos A/Bx/By, somas, contagem. Arredondamento com sinal:
  truncate→zero, floor/ceil direcionais, half-up empate longe de
  zero, half-even empate par.
- Malformado lança `TypeError`/`RangeError`; nada corrigido/saturado.

## Fora de escopo
Endpoint, migration, UI, integração; Spearman/Kendall e significância
(fatias próprias se uso real exigir).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 amostra/janela/pareamento/exclusões;
V-03 escala/arredondamento oficiais; V-04 tetos no fluxo real; V-05
erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1–G9 sintéticos. `npm run check`/`npm test` quando houver
`package-lock`/dependências (AGENTS.md).
