# 080 — Índice de McLoone exato (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/mcLoone.ts` + golden `tests/mcLoone.test.ts`,
branch própria sobre `b3d77c5`, sem empilhar specs 016–079
(branches paralelas). Títulos de PRs abertos não conferidos
(`gh` sem auth).

**Só estatística descritiva, não regra nem alíquota.**
McLoone = Σ(valores abaixo da mediana) / (n_abaixo · mediana),
em [0,1]; 1 = metade inferior na mediana, menor = maior hiato
abaixo da mediana. Mediana exata racional (média dos dois
centrais se n par). Fração reduzida, sem float, sem
população/renda hardcoded. Convenção documentada: ninguém
abaixo de mediana > 0 ⇒ 1; mediana 0 ⇒ indefinido (RangeError).

## Contrato
- Entrada exata `{ valuesCents, scaleDigits, rounding }`, sem chave
  extra/ausente/padrão; `scaleDigits` 0..18; valores bigint ≥ 0,
  teto 256 bits cada; 2..1.000 valores; duplicados contam;
  entrada nunca mutada.
- Saída auditável: McLoone reduzido (den > 0) e escalado com
  `isExactScaled`, classificação, hiato 1−McLoone, mediana
  reduzida, contagem/soma abaixo da mediana e déficit
  n_abaixo·mediana − soma_abaixo. Arredondamento:
  truncate/floor→baixo, ceil→cima, half-up empate→cima,
  half-even empate par.
- Malformado lança `TypeError`/`RangeError`.

## Fora de escopo
Endpoint, migration, UI, integração; definição oficial de renda,
ponderação, janelas e população são fatias próprias (gate).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 população/janela/exclusões;
V-03 escala/arredondamento oficiais; V-04 tetos no fluxo real;
V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1–G9 sintéticos (igualdade, zero abaixo, 1/2, mediana
racional 1/3, invariância, ninguém abaixo, arredondamentos,
varredura 0≤McLoone≤1, malformados). `npm run check`/`npm test`
quando houver `package-lock`/dependências (AGENTS.md).
