# 052 — Mecânica pura de coeficiente de variação exato (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/coefficientOfVariation.ts` + golden
`tests/coefficientOfVariation.test.ts`, branch própria sobre `b3d77c5`,
sem empilhar specs 016–051 (branches paralelas). Títulos de PRs abertos
não conferidos (`gh` sem auth, como 024–051).

**Só estatística descritiva, não regra.** Nenhum valor legal hardcoded.
Amostra, janela, tipo (populacional/amostral), escala e arredondamento
oficiais: gate. CV = desvio-padrão/|média| (adimensional, ≥0; difere do
desvio-padrão da 045, que sai em centavos): CV² é racional exato e o CV
escalado sai por raiz inteira (Newton) + comparação exata contra o meio,
sem float.

## Contrato
- Entrada exata `{ valuesCents, kind, scaleDigits, rounding }`, sem
  chave extra/ausente/padrão; `kind` = `population|sample`,
  `scaleDigits` inteiro 0..18.
- Série de 1..1.000 `bigint` com sinal (amostral exige ≥2), teto
  256 bits em módulo; duplicados/zeros contam; entrada nunca mutada.
- Mecânica: média racional reduzida; variância racional reduzida
  (populacional ÷n², amostral ÷n(n−1) sobre n·Σx²−(Σx)²); CV² =
  variância/média² racional reduzido; CV escalado 10^scaleDigits por
  raiz inteira exata. Média zero lança `RangeError` (CV indefinido,
  mesmo com variância zero). Média negativa usa |média| (CV ≥0) e o
  sinal da média sai auditável à parte.
- Saída auditável: CV escalado, `isExactScaled`, CV² reduzido, média
  reduzida + sinal, variância reduzida, somas Σx/Σx², min/max,
  contagem. Arredondamento (CV≥0): truncate/floor→baixo, ceil→cima,
  half-up empate para cima, half-even empate par.
- Malformado lança `TypeError`/`RangeError`; nada corrigido/saturado.

## Fora de escopo
Endpoint, migration, UI, integração; CV percentual é só escala do
chamador (scaleDigits), sem % implícito; intervalos (fatia própria).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 amostra/janela/exclusões;
V-03 tipo/escala/arredondamento oficiais; V-04 tetos no fluxo real;
V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1–G9 sintéticos. `npm run check`/`npm test` quando houver
`package-lock`/dependências (AGENTS.md).
