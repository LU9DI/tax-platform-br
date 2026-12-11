# 043 — Mecânica pura de média quadrática (RMS) exata (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded: `src/domain/rootMeanSquare.ts`
+ golden `tests/rootMeanSquare.test.ts`, branch própria sobre `b3d77c5`,
sem empilhar specs 016–042 (branches paralelas). Sem módulo prévio na
base. Títulos de PRs abertos não conferidos (`gh` sem auth, como
024–042) — conferência pendente antes de qualquer PR.

**Só estatística descritiva, não regra.** Nenhum valor legal hardcoded.
Amostra, janela e arredondamento oficiais: gate abaixo.

## Contrato
- Entrada exata `{ valuesCents, rounding }`, sem chave extra/ausente/padrão.
- `valuesCents`: 1..1.000 `bigint` com sinal (zero/negativo aceitos:
  quadrado elimina sinal), teto 256 bits em módulo; duplicados contam;
  entrada nunca mutada.
- Mecânica: RMS = sqrt(Σxᵢ²/n) sem float — quadrado médio como fração
  exata reduzida (gcd), raiz por sqrt inteiro (Newton BigInt) e
  arredondamento por comparação inteira exata contra (k+½)².
- Saída auditável: RMS arredondado, quadrado médio exato reduzido,
  soma de quadrados, min/max, contagem, `isExact` (RMS inteiro exato).
  Arredondamento (RMS ≥ 0): truncate/floor→piso, ceil→teto,
  half-up empate para cima, half-even empate par.
- Malformado lança `TypeError`/`RangeError`; nada corrigido/saturado.

## Fora de escopo
Endpoint, migration, UI, integração; RMS ponderado (fatia própria se
uso real exigir).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 amostra/janela/exclusões;
V-03 arredondamento oficial; V-04 tetos no fluxo real; V-05 erro no
contexto; V-06 sign-off de contador.

## Verification
Golden G1–G9 sintéticos. `npm run check`/`npm test` quando houver
`package-lock`/dependências (AGENTS.md).
