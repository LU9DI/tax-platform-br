# 049 — Mecânica pura de Goodman-Kruskal gamma exato (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/goodmanKruskalGamma.ts` + golden
`tests/goodmanKruskalGamma.test.ts`, branch própria sobre `b3d77c5`,
sem empilhar specs 016–048 (branches paralelas). Títulos de PRs
abertos não conferidos (`gh` sem auth, como 024–048).

**Só estatística descritiva, não regra.** Nenhum valor legal hardcoded.
Amostra, janela, pareamento, escala e arredondamento oficiais: gate.
Gamma ignora empates (difere de tau-b da 048): pode ser ±1 mesmo com
empates, desde que não haja par discordante/concordante oposto.

## Contrato
- Entrada exata `{ xValuesCents, yValuesCents, scaleDigits, rounding }`,
  sem chave extra/ausente/padrão; `scaleDigits` inteiro 0..18.
- Séries pareadas mesmo tamanho, 2..1.000 `bigint` com sinal, teto
  256 bits em módulo; duplicados contam; entradas nunca mutadas.
- Mecânica: pares i<j concordantes (C), discordantes (D), empate só
  em x, só em y ou em ambos (excluídos do denominador);
  gamma=(C−D)/(C+D) racional reduzido exato, sem float; gamma
  escalado 10^scaleDigits por divisão inteira exata. C+D=0 (todo par
  empatado em x ou y) lança `RangeError` (indefinido).
- Saída auditável: gamma escalado com sinal, `isExactScaled`, fração
  reduzida, sinal, C, D, empates por tipo, pares não empatados,
  total de pares, contagem. Arredondamento com sinal: truncate→zero,
  floor/ceil direcionais, half-up empate longe de zero, half-even
  empate par.
- Malformado lança `TypeError`/`RangeError`; nada corrigido/saturado.

## Fora de escopo
Endpoint, migration, UI, integração; Somers' D, tau e significância
(fatias próprias se uso real exigir).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 amostra/janela/pareamento/exclusões;
V-03 escala/arredondamento oficiais; V-04 tetos no fluxo real; V-05
erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1–G9 sintéticos. `npm run check`/`npm test` quando houver
`package-lock`/dependências (AGENTS.md).
