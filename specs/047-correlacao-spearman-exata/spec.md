# 047 — Mecânica pura de correlação de Spearman exata (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/spearmanCorrelation.ts` + golden
`tests/spearmanCorrelation.test.ts`, branch própria sobre `b3d77c5`,
sem empilhar specs 016–046 (branches paralelas). Compõe Pearson
(046) sobre postos sem depender dele. Títulos de PRs abertos não
conferidos (`gh` sem auth, como 024–046).

**Só estatística descritiva, não regra.** Nenhum valor legal hardcoded.
Amostra, janela, pareamento, escala e arredondamento oficiais: gate.

## Contrato
- Entrada exata `{ xValuesCents, yValuesCents, scaleDigits, rounding }`,
  sem chave extra/ausente/padrão; `scaleDigits` inteiro 0..18.
- Séries pareadas mesmo tamanho, 2..1.000 `bigint` com sinal, teto
  256 bits em módulo; duplicados contam; entradas nunca mutadas.
- Mecânica: postos médios em empates, dobrados (2×posto, inteiro:
  grupo nas posições i..j → i+j+2); rho = Pearson sobre os postos
  dobrados, A=nΣrx·ry−ΣrxΣry, Bx=nΣrx²−(Σrx)², By idem, sem float;
  rho² racional reduzido exato; rho·10^scaleDigits por Newton inteiro
  (piso) e comparação exata 4p × q(2k+1)² contra o meio. Série
  constante (Bx ou By = 0) lança `RangeError` (indefinido).
- Saída auditável: rho escalado com sinal, `isExactScaled`, rho²
  reduzido, sinal, termos A/Bx/By, postos dobrados de x/y, grupos de
  empate, contagem. Arredondamento com sinal: truncate→zero,
  floor/ceil direcionais, half-up empate longe de zero, half-even
  empate par.
- Malformado lança `TypeError`/`RangeError`; nada corrigido/saturado.

## Fora de escopo
Endpoint, migration, UI, integração; Kendall e significância
(fatias próprias se uso real exigir).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 amostra/janela/pareamento/exclusões;
V-03 escala/arredondamento oficiais; V-04 tetos no fluxo real; V-05
erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1–G9 sintéticos. `npm run check`/`npm test` quando houver
`package-lock`/dependências (AGENTS.md).
