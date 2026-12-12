# 133 — Simpson (overlap) exato (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/simpsonExato.ts` + golden `tests/simpsonExato.test.ts`,
branch `feat/simpson-133` sobre `862d742` (integração local 131–132
sobre a revisão 121–130; PR 54 integrou 016–120 na main).
Títulos de PRs abertos não conferidos (`gh` sem auth).

**Só estatística descritiva, não regra nem alíquota.**
Contagens TP, TN, FP, FN (bigint >= 0).
S = TP/min(TP+FP, TP+FN) = max(precisão, sensibilidade), exato sem
float, fração reduzida (den > 0), em [0,1], sem limiar hardcoded.
Distinto de F1/Jaccard (093/094), Bangdiwala (130), Ochiai² (131) e
Kulczynski (132, média aritmética): aqui só a menor marginal positiva
denomina, ignora TN no valor (TN só entra em Po/prevalência/total
auditáveis). Zero válido (TP=0 com FP,FN>0); fronteira 1 quando a
menor marginal está contida — **não** implica acordo perfeito (pode
haver FP ou FN), por isso `isCompleteOverlap`, não perfect.
Invariante à escala; causalidade não assumida. Sem correção
implícita: indefinido se N=0 ou alguma marginal positiva é 0
(ex.: só TN, só FP ou só FN), lança `RangeError`.

## Contrato
- Entrada exata `{ truePositives, trueNegatives, falsePositives,
  falseNegatives, scaleDigits, rounding }`, sem chave
  extra/ausente/padrão; `scaleDigits` 0..18; contagens
  bigint >= 0 (teto 64 bits); entrada nunca mutada.
- Saída auditável: S reduzido, Po reduzido, precisão/sensibilidade
  reduzidas, menor/maior marginal positiva, produto das marginais
  positivas, marginais, prevalência/risco populacional reduzidos
  (mesmas definições das specs 109–132), numerador/denominador
  brutos, total, escalado com `isExactScaled`, `isCompleteOverlap`,
  classificação zero/positive e as contagens. Arredondamento
  obrigatório sem padrão: truncate, floor, ceil, half-up (empate
  p/ longe de zero), half-even (empate p/ par).
- Malformado lança `TypeError`/`RangeError`.

## Fora de escopo
Endpoint, migration, UI, integração; definição oficial de classe,
janela, desfecho, exposição e interpretação são fatias próprias
(gate). Erro-padrão/p-valor não entregues. Tabelas maiores que 2x2
e múltiplos avaliadores fora de escopo.

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 população/janela/exclusões;
V-03 escala/arredondamento oficiais; V-04 tetos no fluxo real;
V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1–G9 sintéticos (positivo, baixo, zero, fronteira 1 sem
acordo perfeito, invariância de escala, assimétrico, arredondamento
em empate, identidade S=max(precisão,sensibilidade) e 0<=S<=1,
malformados/indefinidos).
`npm run check`/`npm test` quando houver `package-lock`/
dependências (AGENTS.md).
