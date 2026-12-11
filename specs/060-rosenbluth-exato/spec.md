# 060 — Mecânica pura do índice de Rosenbluth/Hall–Tideman exato (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/rosenbluthIndex.ts` + golden
`tests/rosenbluthIndex.test.ts`, branch própria sobre `b3d77c5`,
sem empilhar specs 016–059 (branches paralelas).
Títulos de PRs abertos não conferidos (`gh` sem auth, como 024–059).

**Só estatística descritiva, não regra.** Nenhum limiar de
concentração hardcoded. Série não-negativa com soma >0, ordenada
decrescente com postos 1..n:
R = 1/(2·Σ posto_i·participação_i − 1) = S/(2W − S),
S = soma, W = Σ posto_i·x_(i). Racional exato, 1/n ≤ R ≤ 1
(1/n = igualdade total; 1 = monopólio/único valor positivo).
Recíproco 1/R = (2W − S)/S também exato (número efetivo ponderado
por posto). Empates não afetam W (valores iguais trocam de posto
sem mudar a soma). População, janela, escala e arredondamento
oficiais: gate. Difere de HHI (057): pondera por posto, não por
quadrado da participação; de CRk/Palma (058/059): usa a série
inteira, não só extremos; de Gini/Hoover (055/056): normalização
e leitura próprias (concentração, não desigualdade).

## Contrato
- Entrada exata `{ valuesCents, scaleDigits, rounding }`,
  sem chave extra/ausente/padrão; `scaleDigits` 0..18.
- Série de 1..1.000 `bigint` não-negativos, teto 256 bits;
  duplicados/zeros contam (zeros ocupam os últimos postos);
  entrada nunca mutada (ordenação sobre cópia). Soma zero lança
  `RangeError` (indefinido); negativo lança `RangeError`
  (fora do domínio).
- Saída auditável: R escalado, `isExactScaled`, racional reduzido
  de R e do recíproco, S, W, valores ordenados decrescentes,
  média reduzida, min/max, contagem. Arredondamento:
  truncate/floor→baixo, ceil→cima, half-up empate p/ cima,
  half-even empate par.
- Malformado lança `TypeError`/`RangeError`; nada corrigido/saturado.

## Fora de escopo
Endpoint, migration, UI, integração; limiares de classificação,
ponderação e janelas oficiais são fatias próprias (gate).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 população/janela/exclusões;
V-03 escala/arredondamento oficiais; V-04 tetos no fluxo real;
V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1–G9 sintéticos. `npm run check`/`npm test` quando houver
`package-lock`/dependências (AGENTS.md).
