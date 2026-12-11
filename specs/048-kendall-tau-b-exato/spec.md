# 048 — Mecânica pura de Kendall tau-b exato (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/kendallTauB.ts` + golden `tests/kendallTauB.test.ts`,
branch própria sobre `b3d77c5`, sem empilhar specs 016–047
(branches paralelas). Títulos de PRs abertos não conferidos
(`gh` sem auth, como 024–047).

**Só estatística descritiva, não regra.** Nenhum valor legal hardcoded.
Amostra, janela, pareamento, escala e arredondamento oficiais: gate.

## Contrato
- Entrada exata `{ xValuesCents, yValuesCents, scaleDigits, rounding }`,
  sem chave extra/ausente/padrão; `scaleDigits` inteiro 0..18.
- Séries pareadas mesmo tamanho, 2..1.000 `bigint` com sinal, teto
  256 bits em módulo; duplicados contam; entradas nunca mutadas.
- Mecânica tau-b: pares i<j classificados concordantes (C),
  discordantes (D), empate só em x, só em y ou em ambos;
  S=C−D, n0=n(n−1)/2, n1=Σtx(tx−1)/2, n2=Σty(ty−1)/2,
  tau=S/√((n0−n1)(n0−n2)), sem float; tau² racional reduzido exato;
  tau·10^scaleDigits por Newton inteiro (piso) e comparação exata
  4p × q(2k+1)² contra o meio. Série constante em x ou y
  (fator do denominador = 0) lança `RangeError` (indefinido).
- Saída auditável: tau escalado com sinal, `isExactScaled`, tau²
  reduzido, sinal, S, C, D, empates por tipo, n0/n1/n2, fatores do
  denominador, contagem. Arredondamento com sinal: truncate→zero,
  floor/ceil direcionais, half-up empate longe de zero, half-even
  empate par.
- Malformado lança `TypeError`/`RangeError`; nada corrigido/saturado.

## Fora de escopo
Endpoint, migration, UI, integração; tau-a/tau-c e significância
(fatias próprias se uso real exigir).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 amostra/janela/pareamento/exclusões;
V-03 escala/arredondamento oficiais; V-04 tetos no fluxo real; V-05
erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1–G9 sintéticos. `npm run check`/`npm test` quando houver
`package-lock`/dependências (AGENTS.md).
