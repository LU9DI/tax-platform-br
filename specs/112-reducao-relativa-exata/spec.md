# 112 — Redução relativa exata (modulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/reducaoRelativaExata.ts` + golden
`tests/reducaoRelativaExata.test.ts`, branch propria sobre
`b3d77c5`, sem empilhar specs 016-111 (branches paralelas).
Titulos de PRs abertos nao conferidos (`gh` sem auth).

**So estatistica descritiva, nao regra nem aliquota.**
Contagens TP, TN, FP, FN (bigint >= 0):
riscoPos = TP/(TP+FN), riscoNeg = FP/(FP+TN) (specs 109/110);
RR = riscoPos/riscoNeg; reducao relativa = 1 - RR, logo <= 1
(sem piso: RR grande => valor muito negativo). Sinal preservado;
interpretacao beneficio/dano depende do desfecho e nao e assumida
aqui. RR reduzido e riscos reduzidos tambem expostos. Fracao
reduzida (den > 0, sinal no numerador), sem float, sem limiar
hardcoded. Indefinido se TP+FN=0, FP+TN=0 ou FP=0 (riscoNeg=0):
lanca `RangeError`, nunca disfarca de 0 nem de infinito.

## Contrato
- Entrada exata `{ truePositives, trueNegatives,
  falsePositives, falseNegatives, scaleDigits, rounding }`,
  sem chave extra/ausente/padrao; `scaleDigits` 0..18;
  contagens bigint >= 0 (teto 64 bits); grupos acima > 0 e
  FP > 0 obrigatorios; entrada nunca mutada.
- Saida auditavel: reducao reduzida (den > 0), RR reduzido,
  riscos reduzidos, numerador/denominador brutos, total,
  escalado com `isExactScaled`, classificacao
  negative/zero/positive e as contagens.
  Arredondamento obrigatorio sem padrao, definido p/ sinal:
  truncate (p/ zero), floor (p/ -inf), ceil (p/ +inf),
  half-up (empate p/ longe de zero), half-even (empate p/ par).
- Malformado lanca `TypeError`/`RangeError`.

## Fora de escopo
Endpoint, migration, UI, integracao; definicao oficial de
classe, janela, desfecho e interpretacao sao fatias
proprias (gate).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 populacao/janela/exclusoes;
V-03 escala/arredondamento oficiais; V-04 tetos no fluxo real;
V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1-G9 sinteticos (negativo, positivo, zero, extremo 1 e
FP=0 indefinido, escala, assimetrico, arredondamento c/ sinal,
identidade/limites, malformados/indefinidos).
`npm run check`/`npm test` quando houver
`package-lock`/dependencias (AGENTS.md).
