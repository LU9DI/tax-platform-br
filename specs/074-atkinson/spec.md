# 074 — Índice de Atkinson exato, ε=2 (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/atkinsonIndex.ts` + golden
`tests/atkinsonIndex.test.ts`, branch própria sobre `b3d77c5`, sem
empilhar specs 016–073 (branches paralelas). Títulos de PRs abertos
não conferidos (`gh` sem auth).

**Só estatística descritiva, não regra nem alíquota.**
A = 1 − EDE/média, onde a renda igualmente distribuída equivalente
(EDE) com aversão à desigualdade ε=2 é a média harmônica — único
ε inteiro > 1 com forma racional simples; ε é fixo nesta fatia e
não é parâmetro oficial. A = 0 igualdade, A → 1 desigualdade
extrema; qualquer valor zero com soma > 0 dá A = 1 exato (limite,
EDE = 0). Sensível à base da distribuição (difere de Gini 055, que
é mais sensível ao meio). Fração exata reduzida, sem float, sem
população/renda hardcoded.

## Contrato
- Entrada exata `{ valuesCents, scaleDigits, rounding }`, sem chave
  extra/ausente/padrão; `scaleDigits` 0..18; valores bigint ≥ 0,
  teto 256 bits cada e 16.384 bits somados (a soma de recíprocos
  exata tem denominador da ordem do produto; exceder lança, nada
  é saturado).
- 1..1.000 valores; duplicados contam; entrada nunca mutada;
  soma > 0.
- Saída auditável: A reduzido (den > 0, 0 ≤ A ≤ 1) e escalado com
  `isExactScaled`, classificação, EDE e média reduzidas, soma,
  contagem de zeros. Arredondamento: truncate/floor→baixo (A ≥ 0),
  ceil→cima, half-up empate→cima, half-even empate par.
- Malformado lança `TypeError`/`RangeError`.

## Fora de escopo
Endpoint, migration, UI, integração; outros ε (exigem raízes/log,
sem forma racional geral), definição oficial de renda, ponderação,
janelas e população são fatias próprias (gate).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 população/janela/exclusões;
V-03 ε/escala/arredondamento oficiais; V-04 tetos no fluxo real;
V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1–G9 sintéticos (igualdade, 1/4, 2/11, 1/3, zero→1,
invariância a ordem/escala, arredondamentos, limites 0 ≤ A ≤ 1,
malformados incl. teto de bits). `npm run check`/`npm test` quando
houver `package-lock`/dependências (AGENTS.md).
