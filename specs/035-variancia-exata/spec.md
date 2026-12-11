# 035 — Mecânica pura de variância exata (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded: módulo puro
`src/domain/variance.ts` + golden sintéticos `tests/variance.test.ts`,
em branch própria sobre a base `b3d77c5`, sem empilhar as specs
016–034 (branches paralelas). Não-colisão conferida na base:
`varian` sem ocorrência (a 034 lista desvio como fora-de-escopo;
esta fatia é a variância exata que o precede, sem raiz).
Títulos dos PRs abertos não conferidos (`gh` sem autenticação, como
nas specs 024–034) — conferência pendente antes de qualquer PR.

**Isto é só estatística descritiva, não regra alguma.** Valores são
parâmetros do chamador; nenhum valor legal está hardcoded. O que
entra na amostra, em que janela, com que exclusões, populacional ou
amostral e qual arredondamento oficial são decisões do gate
V-01..V-06 (fonte oficial + contador).

## Objetivo
Pré-requisito mecânico reutilizável e exato (BigInt, sem float) para
fluxos futuros que precisem de dispersão, separado da seleção da
regra (`.agents/skills/tax-rule-verification/SKILL.md`). Erros
clássicos evitados: divisor n vs. n−1 implícito, cancelamento em
float na fórmula de soma de quadrados, variância negativa por
arredondamento, perder centavos além de 2^53. Desvio-padrão fica
fora: a raiz é em geral irracional e exige convenção própria de
aproximação — fatia própria se uso real exigir.

## Contrato
- Entrada exata `{ valuesCents, kind, rounding }`, sem chave
  extra/ausente e sem padrão: `kind` (`population|sample`) e
  `rounding` (`truncate|ceil|floor|half-up|half-even`) obrigatórios.
- `valuesCents`: 1..1.000 itens `bigint` com sinal, teto 256 bits.
  Nada convertido/descartado/deduplicado; duplicados e zeros contam;
  entrada do chamador nunca mutada. `sample` exige n ≥ 2.
- Exato racional: com S = Σx e Q = Σx², o numerador comum é
  n·Q − S² (≥ 0 por Cauchy–Schwarz, exato em BigInt); populacional
  divide por n², amostral por n·(n−1). Exposto reduzido como
  `exactNumerator/exactDenominator` (centavos²), junto de média exata
  reduzida, `sumCents` e `sumOfSquaresCents` para auditoria.
- `varianceCentsSquared`: exato arredondado ao inteiro pela convenção
  pedida (`truncate` direção a zero, `ceil` +∞, `floor` −∞,
  `half-up` mais próximo/empate longe de zero, `half-even` mais
  próximo/empate para o par). Variância nunca é negativa.
- Malformado lança `TypeError`/`RangeError`; nada corrigido/saturado.
  Determinístico, sem locale/aleatoriedade.

## Fora de escopo (v1)
- Endpoint, migration, seed, UI e qualquer integração.
- Janela/período, exclusões, seleção de regime e escolha de `kind` — gate.
- Desvio-padrão (raiz irracional), covariância/correlação, média
  móvel, geométrica/harmônica — fatia própria se uso real exigir.

## Gate de verificação — V-01..V-06 (pendente, bloqueia uso real)
- V-01: fluxo alvo e fundamento (norma/fonte oficial que exige variância).
- V-02: amostra, janela, exclusões e `kind` contra fonte/exemplos oficiais.
- V-03: unidade oficial (centavos² vs. reais²) e arredondamento.
- V-04: janela de valores aceitável e tetos no fluxo real.
- V-05: comportamento de erro no contexto (rejeitar vs. sinalizar).
- V-06: revisão e sign-off de contador sobre V-01..V-05.

## Verification
Golden sintéticos G1–G9 em `tests/variance.test.ts` (clássico
populacional/amostral, constante/single, invariância a translação e
permutação, escala k², empate de arredondamento, malformado, >2^53,
varredura variância ≥ 0 e relação amostral×populacional). Valores
inventados, sem alegação de regra. Rodar `npm run check`/`npm test`
(AGENTS.md) quando houver `package-lock`/dependências.
