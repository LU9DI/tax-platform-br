# 030 — Mecânica pura de fração racional exata (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded: módulo puro
`src/domain/rational.ts` + golden sintéticos `tests/rational.test.ts`,
em branch própria sobre a base `b3d77c5`, sem empilhar as specs
016–029 (branches paralelas). Não-colisão conferida: na base
`b3d77c5`, `rational`/`Rational` não aparece em `src/`, `tests/` nem
`specs/` (só "operational" no checklist da 000). Nas specs 016–029, a
021 compõe fatores numerador/denominador com gcd **interno** e a 024
aplica basis points — nenhuma expõe fração racional assinada
normalizada reutilizável (soma/subtração/divisão/comparação exatas).
Títulos dos PRs abertos não conferidos nesta rodada (`gh` sem
autenticação, como nas specs 024–029) — conferência pendente antes de
qualquer PR desta fatia.

**Isto é só mecânica aritmética, não regra alguma.** O módulo manipula
a fração `numerator/denominator`: normaliza, soma, subtrai, multiplica,
divide, compara. Ele não afirma que fração alguma é alíquota, fator,
índice ou proporção válida, nem como o resultado vira centavos —
arredondamento é parâmetro explícito das specs 021/024 e do chamador,
e a seleção da regra é do gate V-01..V-06 abaixo (fonte oficial +
revisão de contador).

## Objetivo
Pré-requisito mecânico reutilizável e exato (BigInt, sem float) para
fluxos futuros que precisem compor razões já decididas (ex.: somar
proporções, comparar fatores, inverter uma razão) sem perder precisão
nem reinventar gcd/sinal em cada uso, separado da seleção da regra,
conforme `.agents/skills/tax-rule-verification/SKILL.md`. Sem isso,
cada uso cairia em `number` — onde `1/3 + 1/6 !== 1/2` em geral e
inteiros acima de 2^53 perdem unidade em silêncio.

## Contrato
- Fração: objeto exato `{ numerator: bigint, denominator: bigint }`,
  `denominator !== 0`. Forma canônica: denominador positivo, fração
  reduzida pelo gcd, zero como `0/1`, sinal só no numerador.
  Não-objeto, chave extra/ausente ou não-`bigint` lança `TypeError`;
  denominador zero lança `RangeError`. Nada é convertido de
  `number`/`string` nem "corrigido".
- Teto de sanidade anti-DoS `MAX_RATIONAL_BITS = 16_384` bits para
  `|numerator|` e `denominator`, aplicado à entrada e ao resultado de
  cada operação (produto de valores dentro do teto pode estourar e
  lança `RangeError` — nunca satura nem trunca).
- `normalizeRational(value)` → forma canônica;
  `rationalFromInteger(bigint)` → `n/1`.
- `addRationals` / `subtractRationals` / `multiplyRationals` /
  `divideRationals` — exatas, resultado canônico; entradas não
  normalizadas são aceitas. Divisor zero lança `RangeError` (nunca
  `Infinity`/`NaN`).
- `reciprocalRational` (zero lança `RangeError`), `negateRational`,
  `absoluteRational`.
- `compareRationals(a, b)` → `-1 | 0 | 1` por multiplicação cruzada
  exata; `rationalsEqual`; `isIntegerRational` (denominador 1 após
  normalizar).
- Determinístico, sem aleatoriedade/locale; aritmética só em BigInt.
  Sem conversão para `number`/string decimal (centavos é a spec 025;
  percentual bps é a 024) e sem arredondamento neste módulo.

## Fora de escopo (v1)
- Endpoint, migration, seed, UI e qualquer integração.
- Arredondamento para inteiro/centavos e escolha do modo (021/024 e
  gate); parse/format de string decimal ou percentual (024/025).
- Potenciação, raiz, log e qualquer função transcendental; frações
  contínuas e aproximação por denominador limitado — se um uso real
  exigir, entra com parâmetro explícito antes do uso, nunca por padrão.

## Gate de verificação — V-01..V-06 (pendente, bloqueia uso real)
Antes de manipular razão real alguma:
- V-01: obrigação/fluxo alvo e fundamento (norma/fonte oficial que
  define qual razão vale e para quê).
- V-02: como numerador/denominador são determinados a partir do fato
  (fato gerador, regime, exceções) e conferência contra exemplos
  oficiais, não contra memória de implementação.
- V-03: composição permitida (somar/multiplicar/inverter razões é
  válido neste fluxo?) e onde o arredondamento acontece (modo e
  etapa, cf. 021/024) — este módulo não decide nada disso.
- V-04: teto de bits e janela de valores aceitáveis no fluxo real.
- V-05: comportamento de erro no contexto (rejeitar vs. sinalizar).
- V-06: revisão e sign-off de contador sobre V-01..V-05.

## Verification
Golden sintéticos G1–G9 em `tests/rational.test.ts` (normalização
com sinal/gcd/zero canônico, malformado sem conversão, soma/subtração
exatas incl. 1/3+1/6, multiplicação/divisão/recíproco com divisor
zero, negação/absoluto/inteiro, comparação entre representações,
precisão além de 2^53, teto de bits na entrada e no resultado, e
varredura de identidades em frações pequenas assinadas). Valores
inventados, sem alegação de alíquota, fator ou regra. Rodar
`npm run check`/`npm test` (AGENTS.md) quando o ambiente tiver
`package-lock`/dependências.
