# 045 — Mecânica pura de desvio-padrão exato (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/standardDeviation.ts` + golden
`tests/standardDeviation.test.ts`, branch própria sobre `b3d77c5`,
sem empilhar specs 016–044 (branches paralelas). Fecha o item que a
spec 035 (variância) deixou fora de escopo. Títulos de PRs abertos
não conferidos (`gh` sem auth, como 024–044).

**Só estatística descritiva, não regra.** Nenhum valor legal hardcoded.
Amostra, janela, kind e arredondamento oficiais: gate abaixo.

## Contrato
- Entrada exata `{ valuesCents, kind, rounding }`, sem chave
  extra/ausente/padrão; `kind` population|sample (sample exige n≥2).
- `valuesCents`: 1..1.000 `bigint` com sinal, teto 256 bits em módulo;
  duplicados contam; entrada nunca mutada.
- Mecânica: variância racional exata (n·Q−S²)/n² ou /(n·(n−1)) sem
  float, reduzida; raiz por Newton inteiro (piso) e arredondamento
  por comparação exata 4·num × den·(2k+1)² contra o meio.
- Saída auditável: desvio arredondado, `isExact`, variância exata
  reduzida, média exata, soma, soma de quadrados, min/max, contagem.
  Arredondamento (desvio ≥ 0): truncate/floor→piso, ceil→teto,
  half-up empate para cima, half-even empate par.
- Malformado lança `TypeError`/`RangeError`; nada corrigido/saturado.

## Fora de escopo
Endpoint, migration, UI, integração; coeficiente de variação e
desvio ponderado (fatias próprias se uso real exigir).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 amostra/janela/kind/exclusões;
V-03 arredondamento oficial; V-04 tetos no fluxo real; V-05 erro no
contexto; V-06 sign-off de contador.

## Verification
Golden G1–G9 sintéticos. `npm run check`/`npm test` quando houver
`package-lock`/dependências (AGENTS.md).
