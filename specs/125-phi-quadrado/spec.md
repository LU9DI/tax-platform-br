# 125 — Phi ao quadrado exato (modulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/phiQuadradoExato.ts` + golden
`tests/phiQuadradoExato.test.ts`, branch propria sobre
`b3d77c5`, sem empilhar specs 016-124 (branches paralelas).
Titulos de PRs abertos nao conferidos (`gh` sem auth).

**So estatistica descritiva, nao regra nem aliquota.**
Contagens TP, TN, FP, FN (bigint >= 0):
phi^2 = (TP*TN - FP*FN)^2 /
  ((TP+FN)(FP+TN)(TP+FP)(FN+TN)), em [0,1].
E o quadrado do coeficiente phi (equivalente a chi2/N na
tabela 2x2), entregue exato sem raiz quadrada nem float.
Distinto do Q de Yule (spec 124, [-1,1] com sinal): aqui a
magnitude perde o sinal, por isso a saida expoe tambem
`sign`/classificacao do numerador cruzado. Zero e fronteira
1 (associacao perfeita) validos, invariante a escala das
contagens, causalidade nao assumida. Sem correcao de
Haldane-Anscombe implicita: indefinido se qualquer marginal
for zero, lanca `RangeError`. Fracao reduzida (den > 0), sem
limiar hardcoded.

## Contrato
- Entrada exata `{ truePositives, trueNegatives,
  falsePositives, falseNegatives, scaleDigits, rounding }`,
  sem chave extra/ausente/padrao; `scaleDigits` 0..18;
  contagens bigint >= 0 (teto 64 bits); as quatro marginais
  > 0 obrigatorias; entrada nunca mutada.
- Saida auditavel: phi^2 reduzido, diferenca cruzada com
  sinal e seu quadrado, marginais, chi2 = N*phi^2 reduzido,
  `isPerfectAssociation` (phi^2 = 1), Pe/riscoPop/riscoPos/
  riscoNeg reduzidos (mesmas definicoes das specs 109-124),
  numerador/denominador brutos, total, escalado com
  `isExactScaled`, classificacao negative/zero/positive do
  sinal e as contagens. Arredondamento obrigatorio sem
  padrao: truncate, floor, ceil, half-up (empate p/ longe de
  zero), half-even (empate p/ par); valor >= 0, sem caso de
  sinal no arredondamento.
- Malformado lanca `TypeError`/`RangeError`.

## Fora de escopo
Endpoint, migration, UI, integracao; definicao oficial de
classe, janela, desfecho, exposicao e interpretacao sao fatias
proprias (gate). Phi com sinal (raiz) nao e entregue: seria
irracional em geral e quebraria a exatidao BigInt.

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 populacao/janela/exclusoes;
V-03 escala/arredondamento oficiais; V-04 tetos no fluxo real;
V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1-G9 sinteticos (positivo/negativo com mesmo phi^2,
zero, fronteira 1, invariancia de escala, assimetrico,
arredondamento em empate, identidade chi2 = N*phi^2 e
phi^2 <= 1, malformados/indefinidos).
`npm run check`/`npm test` quando houver
`package-lock`/dependencias (AGENTS.md).
