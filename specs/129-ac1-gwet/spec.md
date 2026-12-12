# 129 — AC1 de Gwet exato (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/ac1GwetExato.ts` + golden `tests/ac1GwetExato.test.ts`,
branch própria sobre `b3d77c5`, sem empilhar specs 016–127
(branches paralelas; specs 121–128 também locais). Títulos de PRs abertos não conferidos
(`gh` sem auth).

**Só estatística descritiva, não regra nem alíquota.**
Contagens TP, TN, FP, FN (bigint >= 0). Concordância observada
Po = (TP+TN)/N; marginais agrupadas (pooled)
p = (2TP+FP+FN)/(2N), q = (2TN+FP+FN)/(2N); acaso
Pe = 2pq; AC1 = (Po−Pe)/(1−Pe), exato sem float, fração reduzida
(den > 0), em [−1,1], sem limiar hardcoded. Distinto do pi de
Scott (spec 128, Pe=p²+q²) e do kappa de Cohen (spec 095, Pe de
marginais separadas). Zero, negativo e fronteira 1 (concordância
perfeita, inclusive classe única com FP=FN=0) válidos; invariante
à escala das contagens; causalidade não assumida. Sem correção
implícita: indefinido só se N=0, lança `RangeError` (denominador
2N²−AB ≥ N² > 0 quando N>0).

## Contrato
- Entrada exata `{ truePositives, trueNegatives, falsePositives,
  falseNegatives, scaleDigits, rounding }`, sem chave
  extra/ausente/padrão; `scaleDigits` 0..18; contagens
  bigint >= 0 (teto 64 bits); entrada nunca mutada.
- Saída auditável: AC1 reduzido, Po/Pe reduzidos, p/q agrupados
  reduzidos, marginais, prevalência/risco populacional reduzidos
  (mesmas definições das specs 109–127), numerador/denominador
  brutos, total, escalado com `isExactScaled`,
  `isPerfectAgreement`, classificação negative/zero/positive e
  as contagens. Arredondamento obrigatório sem padrão: truncate,
  floor, ceil, half-up (empate p/ longe de zero), half-even
  (empate p/ par), inclusive para AC1 negativo.
- Malformado lança `TypeError`/`RangeError`.

## Fora de escopo
Endpoint, migration, UI, integração; definição oficial de classe,
janela, desfecho, exposição e interpretação são fatias próprias
(gate). Erro-padrão/p-valor não entregues (irracionais).
Tabelas maiores que 2x2 e múltiplos avaliadores fora de escopo.

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 população/janela/exclusões;
V-03 escala/arredondamento oficiais; V-04 tetos no fluxo real;
V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1–G9 sintéticos (positivo, negativo, zero, fronteira 1
inclusive classe única, invariância de escala, assimétrico,
arredondamento em empate, identidade AC1=(Po−Pe)/(1−Pe), Pe=2pq
e −1<=AC1<=1, malformados/indefinidos).
`npm run check`/`npm test` quando houver `package-lock`/
dependências (AGENTS.md).
