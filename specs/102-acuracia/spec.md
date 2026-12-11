# 102 — Acuracia (accuracy) exata (modulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/acuraciaExata.ts` + golden `tests/acuraciaExata.test.ts`,
branch propria sobre `b3d77c5`, sem empilhar specs 016-101
(branches paralelas). Titulos de PRs abertos nao conferidos
(`gh` sem auth).

**So estatistica descritiva, nao regra nem aliquota.**
Contagens TP, TN, FP, FN (bigint >= 0):
ACC = (TP+TN)/total em [0,1]: 1 sem erros, 0 so com erros,
1/2 quando acertos = erros > 0.
Complemento auditavel: taxa de erro = (FP+FN)/total = 1-ACC.
Fracao reduzida, sem float, sem limiar hardcoded.
Se total=0, ACC e indefinida: lanca `RangeError`,
nunca retorna 0/1 disfarcado. Ressalva: acuracia sozinha
engana com classes desbalanceadas — ler junto de
sensibilidade/especificidade/PPV/NPV (specs proprias).

## Contrato
- Entrada exata `{ truePositives, trueNegatives,
  falsePositives, falseNegatives, scaleDigits, rounding }`,
  sem chave extra/ausente/padrao; `scaleDigits` 0..18;
  contagens bigint >= 0 (teto 64 bits); total>0 obrigatorio;
  entrada nunca mutada.
- Saida auditavel: ACC reduzida (den > 0), erro reduzido,
  acertos/erros/total, ACC escalada com `isExactScaled`,
  classificacao zero/below-half/half/above-half/one e
  as contagens. Arredondamento obrigatorio sem padrao
  (truncate, floor, ceil, half-up, half-even).
- Malformado lanca `TypeError`/`RangeError`.

## Fora de escopo
Endpoint, migration, UI, integracao; definicao oficial de
classe, janela e interpretacao sao fatias proprias (gate).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 populacao/janela/exclusoes;
V-03 escala/arredondamento oficiais; V-04 tetos no fluxo real;
V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1-G9 sinteticos (metade, acima, abaixo, um/zero,
escala, assimetrico, arredondamento,
identidade ACC+erro=1 e ACC*total=TP+TN,
malformados/indefinido).
`npm run check`/`npm test` quando houver
`package-lock`/dependencias (AGENTS.md).
