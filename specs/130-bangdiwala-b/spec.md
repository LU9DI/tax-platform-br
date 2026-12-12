# 130 — B de Bangdiwala exato (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/bangdiwalaBExato.ts` + golden `tests/bangdiwalaBExato.test.ts`,
branch própria sobre `b3d77c5`, sem empilhar specs 016–129
(branches paralelas; specs 121–129 também locais). Títulos de PRs abertos não conferidos
(`gh` sem auth).

**Só estatística descritiva, não regra nem alíquota.**
Contagens TP, TN, FP, FN (bigint >= 0).
B = (TP²+TN²) / ((TP+FN)(TP+FP) + (FP+TN)(FN+TN)),
exato sem float, fração reduzida (den > 0), em [0,1], sem limiar
hardcoded. Distinto de kappa/Scott/AC1 (specs 095/128/129): sem
correção pelo acaso, pondera quadrados da diagonal sobre produtos
das marginais correspondentes. Zero (TP=TN=0 com FP,FN>0) e
fronteira 1 (FP=FN=0, inclusive classe única) válidos; invariante
à escala das contagens; causalidade não assumida. Sem correção
implícita: indefinido se N=0 ou denominador 0 (ex.: só FP ou só
FN), lança `RangeError`.

## Contrato
- Entrada exata `{ truePositives, trueNegatives, falsePositives,
  falseNegatives, scaleDigits, rounding }`, sem chave
  extra/ausente/padrão; `scaleDigits` 0..18; contagens
  bigint >= 0 (teto 64 bits); entrada nunca mutada.
- Saída auditável: B reduzido, Po reduzido, soma dos quadrados da
  diagonal, soma dos produtos marginais (e cada produto),
  marginais, prevalência/risco populacional reduzidos (mesmas
  definições das specs 109–129), numerador/denominador brutos,
  total, escalado com `isExactScaled`, `isPerfectAgreement`,
  classificação zero/positive e as contagens. Arredondamento
  obrigatório sem padrão: truncate, floor, ceil, half-up (empate
  p/ longe de zero), half-even (empate p/ par).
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
Golden G1–G9 sintéticos (positivo, baixo, zero, fronteira 1
inclusive classe única, invariância de escala, assimétrico,
arredondamento em empate, identidade B=diag²/produtos e 0<=B<=1,
malformados/indefinidos).
`npm run check`/`npm test` quando houver `package-lock`/
dependências (AGENTS.md).
