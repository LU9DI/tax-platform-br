# 027 — Mecânica pura de intervalos inteiros semiabertos (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded: módulo puro
`src/domain/integerIntervals.ts` + golden sintéticos
`tests/integerIntervals.test.ts`, em branch própria sobre a base
`b3d77c5`, sem empilhar as specs 016–026 (branches paralelas).
As alternativas sugeridas foram descartadas por colisão: arredondamento
parametrizado (half-up/half-even/truncamento/ceil) já existe dentro da
spec 024 (percentual em bps, denominador 10_000, valores não negativos)
e alocação por maior resto é exatamente a spec 023. O tema escolhido —
fusão de intervalos inteiros, lacunas numa faixa e teste de cobertura —
não colide com 016 feriados, 017 mora, 018 parcelamento, 019
compensação, 020 imputação, 021 correção monetária, 022 prazos, 023
rateio, 024 bps, 025 decimal/centavos nem 026 módulo 11. Busca por
`interval` em `src/`, `tests/` e `specs/` na base `b3d77c5` só achou
`INTERVAL` de SQL — nenhuma mecânica de conjunto de intervalos.
Títulos dos PRs abertos não conferidos nesta rodada (`gh` sem
autenticação, como nas specs 024–026) — conferência pendente antes de
qualquer PR desta fatia.

**Isto é só mecânica de conjuntos sobre inteiros, não regra de período
algum.** O módulo funde intervalos semiabertos `[start, end)`, acha
lacunas dentro de uma faixa e testa cobertura de um ponto, com a
política de adjacência **fornecida pelo chamador, sem padrão**. Ele não
afirma que vigência, competência, prescrição ou qualquer outro período
tributário seja semiaberto, contíguo ou fundível — converter datas/
períodos reais para inteiros (e decidir adjacência) é do gate
V-01..V-06 abaixo (fonte oficial + revisão de contador).

## Objetivo
Pré-requisito mecânico reutilizável e exato (BigInt, sem float, sem
`Date`) para fluxos futuros que precisem normalizar conjuntos de
períodos já convertidos a inteiros (ex.: dias-epoch, meses-índice),
separado da seleção da regra do período, conforme
`.agents/skills/tax-rule-verification/SKILL.md`. Sem isso, cada uso
reinventaria ordenação/fusão com `number` e adjacência implícita —
exatamente onde as convenções divergem (intervalo que termina onde o
outro começa: um período só ou dois?).

## Contrato
- Intervalo: `{ start: bigint, end: bigint }` semiaberto
  `[start, end)` — `start` incluído, `end` excluído, comprimento
  `end - start`. `start >= end` (vazio ou invertido) lança
  `RangeError`; não-`bigint` lança `TypeError` (sem conversão
  implícita de `number`/`string`). Lista vazia é válida (conjunto
  vazio), não é erro nem é "corrigida".
- `mergeIntegerIntervals(input)` — entrada obrigatória, sem padrão:
  - `intervals: readonly IntegerInterval[]` — qualquer ordem, com
    sobreposição/aninhamento/duplicatas permitidos; não é mutada
    (nem os objetos). Teto `MAX_INTEGER_INTERVALS = 10_000`.
  - `adjacency: "merge-adjacent" | "keep-adjacent"` — o que fazer com
    `[0,5)` seguido de `[5,9)`: fundir num só ou manter dois.
    Sobreposição de verdade (`next.start < atual.end`) sempre funde.
    Outro valor lança `TypeError`.
  - Retorna `{ intervals, totalLength: bigint, inputCount: number }`:
    intervalos ordenados por `start` (desempate por `end`), disjuntos,
    e o comprimento total coberto, para o chamador auditar sem
    recalcular. Com `keep-adjacent`, vizinhos adjacentes permanecem
    separados mas `totalLength` é o mesmo.
- `findIntegerIntervalGaps(input)` — `intervals` como acima, mais
  `boundStart`/`boundEnd: bigint` com `boundStart < boundEnd`
  (senão `RangeError`). Intervalos são recortados à faixa
  `[boundStart, boundEnd)`; fora dela não contam. Retorna
  `{ gaps, coveredLength, gapLength, boundLength }` (todos `bigint`
  exceto `gaps`), com `coveredLength + gapLength === boundLength`.
  Adjacência não é parâmetro aqui: `[0,5)`+`[5,9)` não deixa lacuna
  em nenhuma das duas políticas, então não há escolha a fazer.
- `isIntegerCovered(input)` — `intervals` + `point: bigint`; `true`
  sse algum intervalo satisfaz `start <= point < end`. A entrada
  inteira é validada antes: intervalo malformado em qualquer posição
  lança, mesmo se outro intervalo já cobrisse o ponto — erro de
  formato não passa por resposta.
- Tetos de sanidade: `MAX_INTEGER_INTERVALS = 10_000` intervalos e
  `MAX_INTEGER_INTERVAL_BITS = 256` bits por extremo/ponto/faixa
  (valor absoluto); acima disso `RangeError`.
- Determinístico, sem `Date`/aleatoriedade/locale; resultado
  independe da ordem de entrada; aritmética só em BigInt.

## Fora de escopo (v1)
- Endpoint, migration, seed, UI e qualquer integração.
- Datas, fusos, calendário e conversão período→inteiro (inclusive
  converter extremo inclusivo de uma fonte para o `end` exclusivo
  daqui): são do gate; o módulo só vê inteiros.
- União/interseção/diferença entre dois conjuntos nomeados, intervalos
  abertos/fechados parametrizados e intervalos com payload/rótulo —
  se um uso real exigir, estende-se com parâmetro explícito antes do
  uso, nunca por padrão.

## Gate de verificação — V-01..V-06 (pendente, bloqueia uso real)
Antes de normalizar período real algum:
- V-01: período/conjunto alvo e fundamento (norma/fonte oficial que
  define os períodos e o que a fusão significa nele).
- V-02: convenção de extremos da fonte (inclusivo/exclusivo) e a
  conversão exata para `[start, end)`, conferida contra exemplos
  oficiais, não contra memória de implementação.
- V-03: semântica de adjacência da fonte: períodos que se encostam
  contam como um só (`merge-adjacent`) ou como dois (`keep-adjacent`)?
- V-04: conversão data/período → inteiro (unidade, origem, fuso,
  calendário) e regras além do conjunto (lacuna tolerada, período
  mínimo, sobreposição proibida vs. fundível).
- V-05: comportamento de erro no contexto (rejeitar vs. sinalizar) e
  limites de magnitude (tetos de sanidade bastam?).
- V-06: revisão e sign-off de contador sobre V-01..V-05.

## Verification
Golden sintéticos G1–G8 em `tests/integerIntervals.test.ts` (fusão de
sobrepostos fora de ordem, adjacência nas duas políticas, aninhado/
duplicado, negativos e lista vazia, lacunas com recorte à faixa,
cobertura nos extremos, malformado sem conversão, tetos na fronteira,
varredura exaustiva de subconjuntos contra força bruta e não-mutação).
Valores inventados, sem alegação de regra de período. Rodar
`npm run check`/`npm test` (AGENTS.md) quando o ambiente tiver
`package-lock`/dependências.
