# 124 — Q de Yule exato (modulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/yuleQExato.ts` + golden
`tests/yuleQExato.test.ts`, branch propria sobre
`b3d77c5`, sem empilhar specs 016-123 (branches paralelas).
Titulos de PRs abertos nao conferidos (`gh` sem auth).

**So estatistica descritiva, nao regra nem aliquota.**
Contagens TP, TN, FP, FN (bigint >= 0):
Q = (TP*TN - FP*FN)/(TP*TN + FP*FN) = (OR-1)/(OR+1), em [-1,1].
Distinto da razao de chances (spec 122, [0,inf)) e da
diferenca de chances (spec 123, (-inf,inf)): aqui e
associacao normalizada, sinal preservado, invariante a escala
das contagens, zero e fronteiras +-1 validos, causalidade nao
assumida. Sem correcao de Haldane-Anscombe implicita:
indefinido se TP*TN + FP*FN = 0, lanca `RangeError`. Fracao
reduzida (den > 0, sinal no numerador), sem float, sem limiar
hardcoded.

## Contrato
- Entrada exata `{ truePositives, trueNegatives,
  falsePositives, falseNegatives, scaleDigits, rounding }`,
  sem chave extra/ausente/padrao; `scaleDigits` 0..18;
  contagens bigint >= 0 (teto 64 bits); TP*TN+FP*FN > 0
  obrigatorio; entrada nunca mutada.
- Saida auditavel: Q reduzido, produtos cruzados
  TP*TN/FP*FN, `isBoundary` (|Q|=1), Pe/riscoPop/riscoPos/
  riscoNeg reduzidos, numerador/denominador brutos, total,
  escalado com `isExactScaled`, classificacao
  negative/zero/positive e as contagens. Arredondamento
  obrigatorio sem padrao, definido p/ sinal: truncate
  (p/ zero), floor (p/ -inf), ceil (p/ +inf), half-up
  (empate p/ longe de zero), half-even (empate p/ par).
- Malformado lanca `TypeError`/`RangeError`.

## Fora de escopo
Endpoint, migration, UI, integracao; definicao oficial de
classe, janela, desfecho, exposicao e interpretacao sao fatias
proprias (gate).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 populacao/janela/exclusoes;
V-03 escala/arredondamento oficiais; V-04 tetos no fluxo real;
V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1-G9 sinteticos (positivo/negativo/zero, fronteiras
+-1, invariancia de escala, assimetrico, arredondamento com
sinal, identidade Q=(OR-1)/(OR+1) e |Q|<=1,
malformados/indefinidos).
`npm run check`/`npm test` quando houver
`package-lock`/dependencias (AGENTS.md).
