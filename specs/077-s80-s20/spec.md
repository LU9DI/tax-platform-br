# 077 — Razão S80/S20 exata (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/quintileShareRatio.ts` + golden
`tests/quintileShareRatio.test.ts`, branch própria sobre `b3d77c5`, sem
empilhar specs 016–076 (branches paralelas). Títulos de PRs abertos
não conferidos (`gh` sem auth).

**Só estatística descritiva, não regra nem alíquota.**
Razão entre a participação do quintil superior (S80) e a do
quintil inferior (S20) na soma total, com divisão fracionária
exata da observação de fronteira quando n não é múltiplo de 5
(ordenadas de Lorenz em 1/5 e 4/5, spec 061). Razão ≥ 1; =1
quintis iguais. Fração exata reduzida, sem float, sem
população/renda hardcoded.

## Contrato
- Entrada exata `{ valuesCents, scaleDigits, rounding }`, sem chave
  extra/ausente/padrão; `scaleDigits` 0..18; valores bigint ≥ 0,
  teto 256 bits cada; 5..1.000 valores; duplicados contam;
  entrada nunca mutada; soma > 0 e quintil inferior > 0
  (senão razão indefinida/infinita).
- Saída auditável: razão reduzida (den > 0, ≥ 1) e escalada com
  `isExactScaled`, classificação, participações S20/S80
  reduzidas, somas dos quintis ×5, observações inteiras por
  quintil e fração de fronteira (n mod 5)/5, soma e zeros.
  Arredondamento: truncate/floor→baixo (razão ≥ 0), ceil→cima,
  half-up empate→cima, half-even empate par.
- Malformado lança `TypeError`/`RangeError`.

## Fora de escopo
Endpoint, migration, UI, integração; definição oficial de renda,
ponderação, janelas e população são fatias próprias (gate).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 população/janela/exclusões;
V-03 escala/arredondamento oficiais; V-04 tetos no fluxo real;
V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1–G9 sintéticos (igualdade, razão 5, n=10, fronteiras
n=6/n=7, zeros, invariância a ordem/escala, arredondamentos,
malformados). `npm run check`/`npm test` quando houver
`package-lock`/dependências (AGENTS.md).
