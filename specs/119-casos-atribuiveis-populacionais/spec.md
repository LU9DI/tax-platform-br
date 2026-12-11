# 119 — Casos atribuiveis populacionais exatos (modulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/casosAtribuiveisPopulacionaisExato.ts` + golden
`tests/casosAtribuiveisPopulacionaisExato.test.ts`, branch propria sobre
`b3d77c5`, sem empilhar specs 016-118 (branches paralelas).
Titulos de PRs abertos nao conferidos (`gh` sem auth).

**So estatistica descritiva, nao regra nem aliquota.**
Contagens TP, TN, FP, FN (bigint >= 0):
casos = TP+FP, riscoNeg = FP/(FP+TN), total = TP+TN+FP+FN;
casos atribuiveis populacionais = casos - total*riscoNeg
= PAR * total (PAR da spec 117).
Distinto do PAR absoluto (spec 117, proporcao), do PIN
(spec 118, reciproco do PAR) e da fracao atribuivel
populacional (spec 114): aqui e a contagem exata (pode ser
fracionaria) do excesso de casos sobre o esperado se toda a
populacao tivesse o risco dos nao expostos; escala com o
tamanho da populacao (x10 nas contagens => x10 no resultado).
Zero e valido (casos = esperado) e nao lanca, ao contrario
do PIN; sinal preservado; causalidade nao assumida.
Fracao reduzida (den > 0, sinal no numerador), sem float,
sem limiar hardcoded. Indefinido se TP+FN=0 ou FP+TN=0:
lanca `RangeError`, nunca disfarca de 0.

## Contrato
- Entrada exata `{ truePositives, trueNegatives,
  falsePositives, falseNegatives, scaleDigits, rounding }`,
  sem chave extra/ausente/padrao; `scaleDigits` 0..18;
  contagens bigint >= 0 (teto 64 bits); grupos acima > 0
  obrigatorios; entrada nunca mutada.
- Saida auditavel: casos atribuiveis reduzidos (den > 0),
  PAR/Pe/riscoPop/riscoPos/riscoNeg reduzidos, casos,
  esperado (total*riscoNeg) reduzido, numerador/denominador
  brutos, total, escalado com `isExactScaled`, classificacao
  negative/zero/positive e as contagens.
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
Golden G1-G9 sinteticos (positivo, negativo, zero valido,
FP=0, escala x10, assimetrico, arredondamento c/ sinal,
identidade atribuiveis = PAR*total = casos - esperado,
malformados/indefinidos).
`npm run check`/`npm test` quando houver
`package-lock`/dependencias (AGENTS.md).
