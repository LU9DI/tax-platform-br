# 104 — Markedness (deltaP) exata (modulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/markednessExata.ts` + golden
`tests/markednessExata.test.ts`, branch propria sobre
`b3d77c5`, sem empilhar specs 016-103 (branches paralelas).
Titulos de PRs abertos nao conferidos (`gh` sem auth).

**So estatistica descritiva, nao regra nem aliquota.**
Contagens TP, TN, FP, FN (bigint >= 0):
MK = PPV + NPV - 1 = TP/(TP+FP) + TN/(TN+FN) - 1 em [-1,1]:
1 sem erros, -1 so com erros, 0 quando PPV+NPV=1.
Complemento preditivo da informedness/Youden (spec 096):
mede quanto a predicao marca a classe real.
PPV e NPV reduzidos tambem expostos. Fracao reduzida
(den > 0, sinal no numerador), sem float, sem limiar hardcoded.
Se TP+FP=0 ou TN+FN=0, MK e indefinida: lanca `RangeError`,
nunca retorna 0/1/-1 disfarcado.

## Contrato
- Entrada exata `{ truePositives, trueNegatives,
  falsePositives, falseNegatives, scaleDigits, rounding }`,
  sem chave extra/ausente/padrao; `scaleDigits` 0..18;
  contagens bigint >= 0 (teto 64 bits);
  TP+FP>0 e TN+FN>0 obrigatorios; entrada nunca mutada.
- Saida auditavel: MK reduzida (den > 0), PPV/NPV reduzidos,
  MK escalada com `isExactScaled`, classificacao
  minus-one/negative/zero/positive/one e as contagens.
  Arredondamento obrigatorio sem padrao, definido p/ sinal:
  truncate (p/ zero), floor (p/ -inf), ceil (p/ +inf),
  half-up (empate p/ longe de zero), half-even (empate p/ par).
- Malformado lanca `TypeError`/`RangeError`.

## Fora de escopo
Endpoint, migration, UI, integracao; definicao oficial de
classe, janela e interpretacao sao fatias proprias (gate).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 populacao/janela/exclusoes;
V-03 escala/arredondamento oficiais; V-04 tetos no fluxo real;
V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1-G9 sinteticos (zero, positivo, negativo, extremos,
escala, assimetrico, arredondamento com sinal, identidade
MK=PPV+NPV-1, malformados/indefinido).
`npm run check`/`npm test` quando houver
`package-lock`/dependencias (AGENTS.md).
