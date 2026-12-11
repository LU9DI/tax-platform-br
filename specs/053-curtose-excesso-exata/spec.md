# 053 — Mecânica pura de curtose em excesso exata (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/excessKurtosis.ts` + golden
`tests/excessKurtosis.test.ts`, branch própria sobre `b3d77c5`, sem
empilhar specs 016–052 (branches paralelas). Títulos de PRs abertos
não conferidos (`gh` sem auth, como 024–052).

**Só estatística descritiva, não regra.** Nenhum valor legal hardcoded.
Amostra, janela, tipo (populacional/amostral), escala e arredondamento
oficiais: gate. Populacional g2 = m4/m2² − 3; amostral Fisher
G2 = (n−1)/((n−2)(n−3))·((n+1)g2 + 6). Racional reduzido exato sem
float: com A = n·Σx²−(Σx)² e B = n³Σx⁴−4n²(Σx)(Σx³)+6n(Σx)²Σx²−3(Σx)⁴,
m2 = A/n², m4 = B/n⁴ e g2 = (B−3A²)/A². Difere da variância (035),
do desvio-padrão (045) e do CV (052): aqui o quarto momento
padronizado, adimensional e com sinal (≥ −2 no populacional).

## Contrato
- Entrada exata `{ valuesCents, kind, scaleDigits, rounding }`, sem
  chave extra/ausente/padrão; `kind` = `population|sample`,
  `scaleDigits` inteiro 0..18.
- Série de 2..1.000 `bigint` com sinal (amostral exige ≥4, denominador
  (n−2)(n−3)), teto 256 bits em módulo; duplicados/zeros contam;
  entrada nunca mutada. Variância zero lança `RangeError` (indefinido).
- Saída auditável: curtose escalada, `isExactScaled`, racional
  reduzido do tipo pedido e o populacional, média/m2/m4 reduzidos,
  somas Σx..Σx⁴, min/max, contagem. Arredondamento com sinal:
  truncate→zero, floor/ceil direcionais, half-up empate longe de
  zero, half-even empate par.
- Malformado lança `TypeError`/`RangeError`; nada corrigido/saturado.

## Fora de escopo
Endpoint, migration, UI, integração; assimetria (skewness) e
intervalos são fatias próprias.

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 amostra/janela/exclusões;
V-03 tipo/escala/arredondamento oficiais; V-04 tetos no fluxo real;
V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1–G9 sintéticos. `npm run check`/`npm test` quando houver
`package-lock`/dependências (AGENTS.md).
