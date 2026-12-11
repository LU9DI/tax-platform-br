# 106 — Indice de prevalencia de Byrt exato (modulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/prevalenciaByrtExata.ts` + golden
`tests/prevalenciaByrtExata.test.ts`, branch propria sobre
`b3d77c5`, sem empilhar specs 016-105 (branches paralelas).
Titulos de PRs abertos nao conferidos (`gh` sem auth).

**So estatistica descritiva, nao regra nem aliquota.**
Contagens TP, TN, FP, FN (bigint >= 0), N = TP+TN+FP+FN:
PI = (TP-TN)/N em [-1,1] (Byrt et al., diagnostico do
paradoxo do kappa, spec 095; companheiro do PABAK, spec 105).
**Nao e a prevalencia** (TP+FN)/N: mede o desequilibrio
entre concordancias positivas e negativas. 1 so com TP,
-1 so com TN, 0 quando TP=TN. Diferenca TP-TN e N tambem
expostos. Fracao reduzida (den > 0, sinal no numerador),
sem float, sem limiar hardcoded. Se N=0, PI e indefinido:
lanca `RangeError`, nunca retorna 0/1/-1 disfarcado.

## Contrato
- Entrada exata `{ truePositives, trueNegatives,
  falsePositives, falseNegatives, scaleDigits, rounding }`,
  sem chave extra/ausente/padrao; `scaleDigits` 0..18;
  contagens bigint >= 0 (teto 64 bits); N>0 obrigatorio;
  entrada nunca mutada.
- Saida auditavel: PI reduzido (den > 0), diferenca TP-TN, N,
  PI escalado com `isExactScaled`, classificacao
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
PI*N=TP-TN e antisimetria TP/TN, malformados/indefinido).
`npm run check`/`npm test` quando houver
`package-lock`/dependencias (AGENTS.md).
