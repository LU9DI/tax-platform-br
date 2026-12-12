# 127 — Contingência ajustada de Sakoda ao quadrado exata (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/contingenciaAjustadaQuadradoExato.ts` + golden
`tests/contingenciaAjustadaQuadradoExato.test.ts`, branch própria sobre
`b3d77c5`, sem empilhar specs 016–126 (branches paralelas).
Títulos de PRs abertos não conferidos (`gh` sem auth).

**Só estatística descritiva, não regra nem alíquota.**
Contagens TP, TN, FP, FN (bigint >= 0). No 2x2,
Cmax = sqrt((k−1)/k) = sqrt(1/2), k = min(linhas, colunas) = 2, e
C_adj² = C²/Cmax² = 2·C² = 2·chi2/(chi2+N)
       = 2·(TP·TN−FP·FN)² / (produto das marginais + (TP·TN−FP·FN)²),
em [0, 1] — normaliza o teto 1/2 do C² da spec 126 para 1.
Entregue exato sem raiz quadrada nem float; a raiz C_adj seria
irracional em geral. Magnitude sem sinal, exposto à parte em
`classification`/`crossDifference`. Zero e fronteira 1 (associação
perfeita) válidos, invariante à escala das contagens, causalidade
não assumida. Sem correção de Haldane-Anscombe implícita:
indefinido se qualquer marginal for zero, lança `RangeError`.
Fração reduzida (den > 0), sem limiar hardcoded.

## Contrato
- Entrada exata `{ truePositives, trueNegatives,
  falsePositives, falseNegatives, scaleDigits, rounding }`,
  sem chave extra/ausente/padrão; `scaleDigits` 0..18;
  contagens bigint >= 0 (teto 64 bits); as quatro marginais
  > 0 obrigatórias; entrada nunca mutada.
- Saída auditável: C_adj² reduzido, diferença cruzada com sinal e
  seu quadrado, marginais, chi2, phi² e C² reduzidos,
  `isPerfectAssociation` (C_adj² = 1), Pe/riscoPop/riscoPos/
  riscoNeg reduzidos (mesmas definições das specs 109–126),
  numerador/denominador brutos de C_adj², total, escalado com
  `isExactScaled`, classificação negative/zero/positive do
  sinal e as contagens. Arredondamento obrigatório sem padrão:
  truncate, floor, ceil, half-up (empate p/ longe de zero),
  half-even (empate p/ par); valor >= 0.
- Malformado lança `TypeError`/`RangeError`.

## Fora de escopo
Endpoint, migration, UI, integração; definição oficial de
classe, janela, desfecho, exposição e interpretação são fatias
próprias (gate). C_adj com raiz e p-valor não entregues (irracionais).
Tabelas maiores que 2x2 fora de escopo (k fixo = 2 aqui).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 população/janela/exclusões;
V-03 escala/arredondamento oficiais; V-04 tetos no fluxo real;
V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1–G9 sintéticos (positivo/negativo com mesmo C_adj², zero,
fronteira 1, invariância de escala, assimétrico,
arredondamento em empate, identidade C_adj² = 2·C² e
C_adj² <= 1, malformados/indefinidos).
`npm run check`/`npm test` quando houver
`package-lock`/dependências (AGENTS.md).
