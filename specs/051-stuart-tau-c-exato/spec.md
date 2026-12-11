# 051 — Mecânica pura de Stuart tau-c exato (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/stuartTauC.ts` + golden `tests/stuartTauC.test.ts`, branch
própria sobre `b3d77c5`, sem empilhar specs 016–050 (branches
paralelas). Títulos de PRs abertos não conferidos (`gh` sem auth,
como 024–050).

**Só estatística descritiva, não regra.** Nenhum valor legal hardcoded.
Amostra, janela, pareamento, categorias, escala e arredondamento
oficiais: gate. Tau-c corrige tabelas retangulares (difere do tau-b da
048, do gamma da 049 e do Somers' D da 050): com `m` = menor número de
valores distintos entre x e y, tau-c = 2·m·(C−D)/(n²·(m−1)).

## Contrato
- Entrada exata `{ xValuesCents, yValuesCents, scaleDigits, rounding }`,
  sem chave extra/ausente/padrão; `scaleDigits` inteiro 0..18.
- Séries pareadas mesmo tamanho, 2..1.000 `bigint` com sinal, teto
  256 bits em módulo; duplicados contam; entradas nunca mutadas.
- Mecânica: pares i<j concordantes (C), discordantes (D), empate só
  em x, só em y ou em ambos; distintos de x e de y; `m = min`.
  tau-c = 2·m·(C−D)/(n²·(m−1)), racional reduzido exato, sem float;
  tau-c escalado 10^scaleDigits por divisão inteira exata. `m < 2`
  (x ou y constante) lança `RangeError` (indefinido).
- Saída auditável: tau-c escalado com sinal, `isExactScaled`, fração
  reduzida, sinal, C, D, empates por tipo, distintos x/y, `m`,
  denominador bruto n²·(m−1), total de pares, contagem. Arredondamento
  com sinal: truncate→zero, floor/ceil direcionais, half-up empate
  longe de zero, half-even empate par.
- Malformado lança `TypeError`/`RangeError`; nada corrigido/saturado.

## Fora de escopo
Endpoint, migration, UI, integração; significância e intervalos
(fatias próprias se uso real exigir).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 amostra/janela/pareamento/
categorias/exclusões; V-03 escala/arredondamento oficiais; V-04
tetos no fluxo real; V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1–G9 sintéticos. `npm run check`/`npm test` quando houver
`package-lock`/dependências (AGENTS.md).
