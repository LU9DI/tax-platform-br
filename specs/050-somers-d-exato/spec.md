# 050 — Mecânica pura de Somers' D exato (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/somersD.ts` + golden `tests/somersD.test.ts`, branch
própria sobre `b3d77c5`, sem empilhar specs 016–049 (branches
paralelas). Títulos de PRs abertos não conferidos (`gh` sem auth,
como 024–049).

**Só estatística descritiva, não regra.** Nenhum valor legal hardcoded.
Amostra, janela, pareamento, variável dependente, escala e
arredondamento oficiais: gate. Somers' D é assimétrico (difere do
gamma da 049, que ignora todos os empates): empates só na variável
dependente entram no denominador; empates só na independente e em
ambas ficam fora.

## Contrato
- Entrada exata `{ xValuesCents, yValuesCents, dependent, scaleDigits,
  rounding }`, sem chave extra/ausente/padrão; `dependent` é `"y"` ou
  `"x"`; `scaleDigits` inteiro 0..18.
- Séries pareadas mesmo tamanho, 2..1.000 `bigint` com sinal, teto
  256 bits em módulo; duplicados contam; entradas nunca mutadas.
- Mecânica: pares i<j concordantes (C), discordantes (D), empate só
  em x, só em y ou em ambos. D(dependente|independente) =
  (C−D)/(C+D+empate só na dependente), racional reduzido exato, sem
  float; D escalado 10^scaleDigits por divisão inteira exata.
  Denominador 0 (independente constante) lança `RangeError`
  (indefinido); dependente constante com independente variável dá 0.
- Saída auditável: D escalado com sinal, `isExactScaled`, fração
  reduzida, sinal, dependente, C, D, empates por tipo, denominador,
  total de pares, contagem. Arredondamento com sinal: truncate→zero,
  floor/ceil direcionais, half-up empate longe de zero, half-even
  empate par.
- Malformado lança `TypeError`/`RangeError`; nada corrigido/saturado.

## Fora de escopo
Endpoint, migration, UI, integração; significância e intervalos
(fatias próprias se uso real exigir).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 amostra/janela/pareamento/exclusões
e escolha da dependente; V-03 escala/arredondamento oficiais; V-04
tetos no fluxo real; V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1–G9 sintéticos. `npm run check`/`npm test` quando houver
`package-lock`/dependências (AGENTS.md).
