# 061 — Ordenadas exatas da curva de Lorenz (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/lorenzOrdinates.ts` + golden
`tests/lorenzOrdinates.test.ts`, branch própria sobre `b3d77c5`,
sem empilhar specs 016–060 (branches paralelas).
Títulos de PRs abertos não conferidos (`gh` sem auth, como 024–060).

**Só estatística descritiva, não regra.** Nenhum limiar hardcoded.
Série não-negativa com soma >0, ordenada crescente; para cada
posto k=1..n, a ordenada de Lorenz é L(k/n) = (Σ_{i≤k} x_(i))/S,
racional exato reduzido, com 0 ≤ L(k/n) ≤ k/n e L(1)=1. Também
expõe o maior afastamento vertical da diagonal,
max_k (k/n − L(k/n)) (primeiro posto que o atinge), racional
exato — leitura auditável da concentração sem resumir a série a
um único índice. Difere de Gini (055, área), Hoover (056, soma
dos afastamentos), HHI/Rosenbluth (057/060, índices únicos) e
CRk/Palma (058/059, extremos): aqui sai a curva inteira, posto a
posto. População, janela, escala e arredondamento oficiais: gate.

## Contrato
- Entrada exata `{ valuesCents, scaleDigits, rounding }`,
  sem chave extra/ausente/padrão; `scaleDigits` 0..18.
- Série de 1..1.000 `bigint` não-negativos, teto 256 bits;
  duplicados/zeros contam (zeros ocupam os primeiros postos, com
  ordenada 0); entrada nunca mutada (ordenação sobre cópia).
  Soma zero lança `RangeError` (indefinido); negativo lança
  `RangeError` (fora do domínio).
- Saída auditável: por posto, valor ordenado, soma acumulada,
  participação populacional k/n e ordenada L reduzidas, L
  escalada com `isExactScaled`; maior afastamento da diagonal
  reduzido + posto; S, média reduzida, min/max, contagem.
  Arredondamento: truncate/floor→baixo, ceil→cima, half-up
  empate p/ cima, half-even empate par.
- Malformado lança `TypeError`/`RangeError`; nada corrigido/saturado.

## Fora de escopo
Endpoint, migration, UI, integração; limiares de classificação,
ponderação, interpolação entre postos e janelas oficiais são
fatias próprias (gate).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 população/janela/exclusões;
V-03 escala/arredondamento oficiais; V-04 tetos no fluxo real;
V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1–G9 sintéticos. `npm run check`/`npm test` quando houver
`package-lock`/dependências (AGENTS.md).
