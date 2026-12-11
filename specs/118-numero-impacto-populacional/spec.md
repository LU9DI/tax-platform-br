# 118 — Numero de impacto populacional exato (modulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/numeroImpactoPopulacionalExato.ts` + golden
`tests/numeroImpactoPopulacionalExato.test.ts`, branch propria sobre
`b3d77c5`, sem empilhar specs 016-117 (branches paralelas).
Titulos de PRs abertos nao conferidos (`gh` sem auth).

**So estatistica descritiva, nao regra nem aliquota.**
Contagens TP, TN, FP, FN (bigint >= 0):
riscoPop = (TP+FP)/total, riscoNeg = FP/(FP+TN),
PAR = riscoPop - riscoNeg (spec 117);
numero de impacto populacional PIN = 1/PAR, com |PIN| > 1
quando definido (|PAR| < 1 estrito e PAR != 0).
Distinto do NNT (spec 111, reciproco da diferenca de riscos
expostos vs nao expostos) e do PAR absoluto (spec 117):
aqui o denominador e o excesso populacional contra o risco
dos nao expostos aplicado a populacao inteira.
FP=0 e valido se PAR != 0 (PIN = total/(TP+FP) nesse caso);
PAR=0 (inclusive TP=FP=0) e indefinido.
Sinal preservado; interpretacao causal/beneficio/dano nao
e assumida aqui. Fracao reduzida (den > 0, sinal no
numerador), sem float, sem limiar hardcoded. Indefinido se
TP+FN=0, FP+TN=0 ou PAR=0: lanca `RangeError`, nunca
disfarca de 0/infinito.

## Contrato
- Entrada exata `{ truePositives, trueNegatives,
  falsePositives, falseNegatives, scaleDigits, rounding }`,
  sem chave extra/ausente/padrao; `scaleDigits` 0..18;
  contagens bigint >= 0 (teto 64 bits); grupos acima > 0
  obrigatorios; entrada nunca mutada.
- Saida auditavel: PIN reduzido (den > 0), PAR/Pe/riscoPop/
  riscoPos/riscoNeg reduzidos, numerador/denominador brutos,
  total, escalado com `isExactScaled`, classificacao
  negative/positive (zero impossivel) e as contagens.
  Arredondamento obrigatorio sem padrao, definido p/ sinal:
  truncate (p/ zero), floor (p/ -inf), ceil (p/ +inf),
  half-up (empate p/ longe de zero), half-even (empate p/ par).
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
Golden G1-G9 sinteticos (positivo, negativo, PAR=0 indefinido,
FP=0 valido, escala, assimetrico, arredondamento c/ sinal,
identidade PIN*PAR=1 e |PIN|>1, malformados/indefinidos).
`npm run check`/`npm test` quando houver
`package-lock`/dependencias (AGENTS.md).
