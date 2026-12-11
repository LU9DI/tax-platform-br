# 024 — Mecânica pura de percentual em basis points (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded: módulo puro
`src/domain/basisPoints.ts` + golden sintéticos
`tests/basisPoints.test.ts`, em branch própria sobre a base
`b3d77c5`, sem empilhar as specs 016–023 (branches paralelas).
Busca por `basis|bps|percent|arredond|rounding` em `src/`, `specs/`,
`tests/` e README na base `b3d77c5` não encontrou mecânica de
percentual/arredondamento existente. Títulos dos PRs abertos #38–#53
não puderam ser conferidos nesta rodada (`gh` sem autenticação) —
conferência pendente antes de qualquer PR desta fatia.

**Isto é só mecânica aritmética, não regra legal.** O módulo aplica
uma taxa em basis points (10_000 bps = 100%) fornecida pelo chamador
sobre uma base em centavos, com modo de arredondamento também
fornecido. Ele não afirma que algum tributo use percentual, qual
taxa vale, qual é a base ou qual arredondamento a fonte manda —
qualquer uso tributário real continua bloqueado pelo gate
V-01..V-06 abaixo (fonte oficial + revisão de contador).

## Objetivo
Percentual exato sem float, separado da seleção da regra, conforme
`.agents/skills/tax-rule-verification/SKILL.md` (arredondamento
explícito, nunca padrão silencioso). Pré-requisito de fluxos futuros
que apliquem taxa sobre base (e complemento da spec 023, que já
pedia escalar pesos para inteiros como bps).

## Contrato
- Entrada, **tudo obrigatório e sem padrão**: `baseCents` (bigint
  ≥ 0), `rateBps` (bigint ≥ 0; pode passar de 10_000 — a mecânica
  não impõe teto legal) e `rounding` (`"truncate"` piso |
  `"ceil"` teto se houver fração | `"half-up"` sobe se fração
  ≥ 1/2 | `"half-even"` sobe se > 1/2, empate exato vai ao par).
  Nenhuma conversão implícita: `number`, `string`, `null` lançam.
- Valor exato: fração `baseCents * rateBps / 10_000` em BigInt, sem
  arredondamento intermediário nem float.
- Saída auditável: `amountCents` (final), `numerator`,
  `denominator` (10_000), `floorCents`, `remainder` em [0, 9_999]
  e `roundedUp`. Invariantes: `floorCents*10_000 + remainder ==
  numerator`; `amountCents` é piso ou piso+1; resto zero nunca sobe.
- Tetos de sanidade: base e taxa com no máximo 256 bits cada
  (`MAX_BASIS_POINTS_BITS`); acima lança `RangeError`.
- Determinístico, sem `Date`/aleatoriedade; não muta a entrada.

## Fora de escopo (v1)
- Endpoint, migration, seed, UI e qualquer integração.
- Seleção da regra: alíquota real, base de cálculo, unidade de
  arredondamento oficial (centavo/real), valores negativos
  (estorno — specs 019/020), faixas progressivas, tetos/pisos
  legais e percentual sobre percentual em cascata — tudo do gate.
- Taxa fracionária além de bps: quem chama escala antes (ex.:
  centésimos de bp viram numerador próprio); sem float no módulo.

## Gate de verificação — V-01..V-06 (pendente, bloqueia uso real)
Antes de passar parâmetros reais ou exibir valores:
- V-01: fundamento do percentual pretendido (norma, tributo,
  perfil, vigência) em fonte oficial.
- V-02: taxa aplicável e sua precisão/escala (bps bastam?).
- V-03: base de cálculo exata e período.
- V-04: arredondamento exigido pela fonte (modo + unidade) — é o
  que preenche `rounding`; modo diferente dos quatro exige estender
  o módulo antes do uso.
- V-05: faixas, tetos/pisos, negativos e cascata, se a regra tiver.
- V-06: revisão e sign-off de contador sobre V-01..V-05.

## Verification
Golden sintéticos G1–G10 em `tests/basisPoints.test.ts` (exato nos
4 modos, fração abaixo/acima da metade, metade exata half-up vs
half-even, taxa >100%, breakdown campo a campo, BigInt além de
`Number` incl. 2^53+1 e 10^30+1, malformado sem conversão, teto de
bits na fronteira, varredura de invariantes). Valores inventados,
sem alegação de validação legal. Rodar `npm run check`/`npm test`
(AGENTS.md) quando o ambiente tiver `package-lock`/dependências.
