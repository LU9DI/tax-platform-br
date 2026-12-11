# 110 — Diferenca de riscos exata (modulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/diferencaRiscosExata.ts` + golden
`tests/diferencaRiscosExata.test.ts`, branch propria sobre
`b3d77c5`, sem empilhar specs 016-109 (branches paralelas).
Titulos de PRs abertos nao conferidos (`gh` sem auth).

**So estatistica descritiva, nao regra nem aliquota.**
Contagens TP, TN, FP, FN (bigint >= 0):
RD = TP/(TP+FN) - FP/(FP+TN)
   = [TP*(FP+TN) - FP*(TP+FN)] / [(TP+FN)*(FP+TN)] em [-1,1],
distinta do risco relativo (spec 109, razao) e do DOR (097).
Riscos positivo e negativo reduzidos tambem expostos.
Fracao reduzida (den > 0, sinal no numerador), sem float,
sem limiar hardcoded. Indefinido se TP+FN=0 ou FP+TN=0
(grupo vazio): lanca `RangeError`, nunca disfarca de 0.
FP=0 e valido aqui (risco de referencia 0, RD = risco positivo).

## Contrato
- Entrada exata `{ truePositives, trueNegatives,
  falsePositives, falseNegatives, scaleDigits, rounding }`,
  sem chave extra/ausente/padrao; `scaleDigits` 0..18;
  contagens bigint >= 0 (teto 64 bits); grupos acima
  > 0 obrigatorios; entrada nunca mutada.
- Saida auditavel: RD reduzido (den > 0), riscos reduzidos,
  numerador/denominador brutos, total, RD escalado com
  `isExactScaled`, classificacao negative/zero/positive
  e as contagens. Arredondamento obrigatorio sem padrao,
  definido p/ sinal: truncate (p/ zero), floor (p/ -inf),
  ceil (p/ +inf), half-up (empate p/ longe de zero),
  half-even (empate p/ par).
- Malformado lanca `TypeError`/`RangeError`.

## Fora de escopo
Endpoint, migration, UI, integracao; definicao oficial de
classe, janela e interpretacao sao fatias proprias (gate).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 populacao/janela/exclusoes;
V-03 escala/arredondamento oficiais; V-04 tetos no fluxo real;
V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1-G9 sinteticos (neutro, acima, abaixo, extremos
+-1, escala, assimetrico, arredondamento c/ sinal,
identidade/limites, malformados/indefinidos).
`npm run check`/`npm test` quando houver
`package-lock`/dependencias (AGENTS.md).
