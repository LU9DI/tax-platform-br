# 058 — Mecânica pura da razão de concentração top-k (CRk) exata (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/concentrationRatio.ts` + golden
`tests/concentrationRatio.test.ts`, branch própria sobre `b3d77c5`,
sem empilhar specs 016–057 (branches paralelas).
Títulos de PRs abertos não conferidos (`gh` sem auth, como 024–057).

**Só estatística descritiva, não regra.** Nenhum k nem limiar
legal/de concentração hardcoded: k é parametrizado obrigatório.
Série não-negativa, soma S>0: CRk = (soma dos k maiores)/S ∈ (0,1],
racional exato, com k/n ≤ CRk ≤ 1 e CRk monótono em k. Empate no
valor de corte não altera a soma; contagens acima/no corte e o
próximo valor são auditáveis. População, janela, k, escala e
arredondamento oficiais: gate. Difere de Gini (055), Hoover (056) e
HHI (057): aqui participação direta dos k maiores, sem quadrados.

## Contrato
- Entrada exata `{ valuesCents, k, scaleDigits, rounding }`, sem
  chave extra/ausente/padrão; `k` inteiro 1..n, `scaleDigits` 0..18.
- Série de 1..1.000 `bigint` não-negativos, teto 256 bits;
  duplicados/zeros contam; entrada nunca mutada (ordenação sobre
  cópia). Soma zero lança `RangeError` (indefinido); negativo lança
  `RangeError` (fora do domínio); k fora de 1..n lança `RangeError`.
- Saída auditável: CRk escalado, `isExactScaled`, racional reduzido
  do CRk e do restante, soma top-k/restante/total, valores top-k
  (desc) e ordenados (asc), corte, próximo valor (ou null),
  contagens do empate, média reduzida, min/max, contagem, k.
  Arredondamento: truncate/floor→baixo, ceil→cima, half-up empate
  p/ cima, half-even empate par.
- Malformado lança `TypeError`/`RangeError`; nada corrigido/saturado.

## Fora de escopo
Endpoint, migration, UI, integração; CRk ponderado, por grupos,
por percentil ou com limiares de classificação são fatias próprias
(gate).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 população/janela/exclusões;
V-03 k/escala/arredondamento oficiais; V-04 tetos no fluxo real;
V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1–G9 sintéticos. `npm run check`/`npm test` quando houver
`package-lock`/dependências (AGENTS.md).
