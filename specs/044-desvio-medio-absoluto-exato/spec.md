# 044 — Mecânica pura de desvio médio absoluto exato (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/meanAbsoluteDeviation.ts` + golden
`tests/meanAbsoluteDeviation.test.ts`, branch própria sobre `b3d77c5`,
sem empilhar specs 016–043 (branches paralelas). Sem módulo prévio na
base. Títulos de PRs abertos não conferidos (`gh` sem auth, como
024–043) — conferência pendente antes de qualquer PR.

**Só estatística descritiva, não regra.** Nenhum valor legal hardcoded.
Amostra, janela, centro (média × mediana) e arredondamento oficiais:
gate abaixo.

## Contrato
- Entrada exata `{ valuesCents, rounding }`, sem chave extra/ausente/padrão.
- `valuesCents`: 1..1.000 `bigint` com sinal, teto 256 bits em módulo;
  duplicados contam; entrada nunca mutada.
- Mecânica: MAD em torno da média = Σ|xi − média|/n sem float —
  Σ|n·xi − soma|/n² como fração exata reduzida (gcd).
- Saída auditável: MAD arredondado, fração exata reduzida, média exata
  reduzida, Σ|n·xi − soma|, min/max, contagem. Arredondamento (MAD ≥ 0):
  truncate/floor→piso, ceil→teto, half-up empate para cima,
  half-even empate par.
- Malformado lança `TypeError`/`RangeError`; nada corrigido/saturado.

## Fora de escopo
Endpoint, migration, UI, integração; MAD em torno da mediana e MAD
ponderado (fatias próprias se uso real exigir).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 amostra/janela/centro/exclusões;
V-03 arredondamento oficial; V-04 tetos no fluxo real; V-05 erro no
contexto; V-06 sign-off de contador.

## Verification
Golden G1–G9 sintéticos. `npm run check`/`npm test` quando houver
`package-lock`/dependências (AGENTS.md).
