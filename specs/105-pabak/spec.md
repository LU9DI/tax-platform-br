# 105 — PABAK exato (modulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/pabakExato.ts` + golden `tests/pabakExato.test.ts`,
branch propria sobre `b3d77c5`, sem empilhar specs 016-104
(branches paralelas). Titulos de PRs abertos nao conferidos
(`gh` sem auth).

**So estatistica descritiva, nao regra nem aliquota.**
Contagens TP, TN, FP, FN (bigint >= 0), N = TP+TN+FP+FN,
Po = (TP+TN)/N (concordancia observada, spec 102):
PABAK = 2*Po - 1 = (TP+TN-FP-FN)/N em [-1,1]
(prevalence-adjusted bias-adjusted kappa, forma 2 categorias):
1 sem erros, -1 so com erros, 0 quando Po=1/2.
Po reduzido e N tambem expostos. Fracao reduzida
(den > 0, sinal no numerador), sem float, sem limiar hardcoded.
Se N=0, PABAK e indefinido: lanca `RangeError`,
nunca retorna 0/1/-1 disfarcado.

## Contrato
- Entrada exata `{ truePositives, trueNegatives,
  falsePositives, falseNegatives, scaleDigits, rounding }`,
  sem chave extra/ausente/padrao; `scaleDigits` 0..18;
  contagens bigint >= 0 (teto 64 bits); N>0 obrigatorio;
  entrada nunca mutada.
- Saida auditavel: PABAK reduzido (den > 0), Po reduzido, N,
  PABAK escalado com `isExactScaled`, classificacao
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
PABAK=2*Po-1, malformados/indefinido).
`npm run check`/`npm test` quando houver
`package-lock`/dependencias (AGENTS.md).
