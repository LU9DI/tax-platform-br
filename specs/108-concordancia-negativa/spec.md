# 108 — Concordancia especifica negativa exata (modulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/concordanciaNegativaExata.ts` + golden
`tests/concordanciaNegativaExata.test.ts`, branch propria sobre
`b3d77c5`, sem empilhar specs 016-107 (branches paralelas).
Titulos de PRs abertos nao conferidos (`gh` sem auth).

**So estatistica descritiva, nao regra nem aliquota.**
Contagens TP, TN, FP, FN (bigint >= 0):
NSA = 2*TN/(2*TN+FP+FN) em [0,1] (Cicchetti-Feinstein),
companheira da concordancia positiva/F1 (spec 093) e
distinta do NPV (spec 101). TP nao entra no indice (so no
total auditavel). Complemento (FP+FN)/(2*TN+FP+FN) = 1-NSA
tambem exposto. Fracao reduzida (den > 0), sem float, sem
limiar hardcoded. Se 2*TN+FP+FN=0 (inclusive so TP), NSA e
indefinida: lanca `RangeError`, nunca retorna 0/1 disfarcado.

## Contrato
- Entrada exata `{ truePositives, trueNegatives,
  falsePositives, falseNegatives, scaleDigits, rounding }`,
  sem chave extra/ausente/padrao; `scaleDigits` 0..18;
  contagens bigint >= 0 (teto 64 bits); denominador bruto
  > 0 obrigatorio; entrada nunca mutada.
- Saida auditavel: NSA reduzida (den > 0), complemento
  reduzido, numerador/denominador brutos, total, NSA
  escalada com `isExactScaled`, classificacao
  zero/below-half/half/above-half/one e as contagens.
  Arredondamento obrigatorio sem padrao: truncate, floor,
  ceil, half-up (empate p/ cima), half-even (empate p/ par).
- Malformado lanca `TypeError`/`RangeError`.

## Fora de escopo
Endpoint, migration, UI, integracao; definicao oficial de
classe, janela e interpretacao sao fatias proprias (gate).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 populacao/janela/exclusoes;
V-03 escala/arredondamento oficiais; V-04 tetos no fluxo real;
V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1-G9 sinteticos (metade, alta, baixa, extremos,
escala, assimetrico, arredondamento, identidade/complemento/
troca FP-FN, malformados/indefinido).
`npm run check`/`npm test` quando houver
`package-lock`/dependencias (AGENTS.md).
