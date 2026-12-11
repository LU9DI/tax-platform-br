# 036 — Mecânica pura de covariância exata (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded: módulo puro
`src/domain/covariance.ts` + golden sintéticos `tests/covariance.test.ts`,
em branch própria sobre a base `b3d77c5`, sem empilhar as specs
016–035 (branches paralelas). Não-colisão conferida na base:
`covari` sem ocorrência (a 035 lista covariância como fora-de-escopo;
esta fatia é a covariância exata, sem correlação/raiz).
Títulos dos PRs abertos não conferidos (`gh` sem autenticação, como
nas specs 024–035) — conferência pendente antes de qualquer PR.

**Isto é só estatística descritiva, não regra alguma.** Valores são
parâmetros do chamador; nenhum valor legal está hardcoded. O que
entra nos pares, em que janela, com que exclusões, populacional ou
amostral e qual arredondamento oficial são decisões do gate
V-01..V-06 (fonte oficial + contador).

## Objetivo
Pré-requisito mecânico reutilizável e exato (BigInt, sem float) para
fluxos futuros que precisem de co-movimento entre duas séries
pareadas, separado da seleção da regra
(`.agents/skills/tax-rule-verification/SKILL.md`). Erros clássicos
evitados: divisor n vs. n−1 implícito, pareamento desalinhado aceito
em silêncio, cancelamento em float, perder o sinal (covariância
negativa é legítima), perder centavos além de 2^53. Correlação fica
fora: exige raízes (em geral irracionais) e convenção própria de
aproximação — fatia própria se uso real exigir.

## Contrato
- Entrada exata `{ xsCents, ysCents, kind, rounding }`, sem chave
  extra/ausente e sem padrão: `kind` (`population|sample`) e
  `rounding` (`truncate|ceil|floor|half-up|half-even`) obrigatórios.
- `xsCents`/`ysCents`: mesmo comprimento, 1..1.000 pares `bigint`
  com sinal, teto 256 bits por valor. Nada convertido/descartado/
  deduplicado/reordenado; duplicados e zeros contam; entradas do
  chamador nunca mutadas. `sample` exige n ≥ 2.
- Exato racional: com Sx=Σx, Sy=Σy, Sxy=Σx·y, o numerador comum é
  n·Sxy − Sx·Sy (com sinal, exato em BigInt); populacional divide
  por n², amostral por n·(n−1). Exposto reduzido como
  `exactNumerator/exactDenominator` (centavos², denominador > 0),
  junto das médias exatas reduzidas de x e y, `sumXCents`,
  `sumYCents` e `sumCrossCents` para auditoria.
- `covarianceCentsSquared`: exato arredondado ao inteiro pela
  convenção pedida (`truncate` direção a zero, `ceil` +∞, `floor`
  −∞, `half-up` mais próximo/empate longe de zero, `half-even`
  mais próximo/empate para o par) — sinal preservado nas direções.
- Malformado lança `TypeError`/`RangeError`; nada corrigido/saturado.
  Determinístico, sem locale/aleatoriedade.

## Fora de escopo (v1)
- Endpoint, migration, seed, UI e qualquer integração.
- Janela/período, exclusões, seleção de regime e escolha de `kind` — gate.
- Correlação, regressão/beta, desvio-padrão (raiz irracional),
  média móvel — fatia própria se uso real exigir.

## Gate de verificação — V-01..V-06 (pendente, bloqueia uso real)
- V-01: fluxo alvo e fundamento (norma/fonte oficial que exige covariância).
- V-02: pares, janela, exclusões e `kind` contra fonte/exemplos oficiais.
- V-03: unidade oficial (centavos² vs. reais²) e arredondamento.
- V-04: janela de valores aceitável e tetos no fluxo real.
- V-05: comportamento de erro no contexto (rejeitar vs. sinalizar).
- V-06: revisão e sign-off de contador sobre V-01..V-05.

## Verification
Golden sintéticos G1–G9 em `tests/covariance.test.ts` (clássico
populacional/amostral, idênticas/opostas/constante, invariância a
translação e permutação pareada, escala k·l, empate de
arredondamento com sinal, malformado incl. comprimentos distintos,
>2^53, varredura Cauchy–Schwarz e relação amostral×populacional).
Valores inventados, sem alegação de regra. Rodar `npm run check`/
`npm test` (AGENTS.md) quando houver `package-lock`/dependências.
