# 042 — Mecânica pura de média harmônica exata (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded: `src/domain/harmonicMean.ts`
+ golden `tests/harmonicMean.test.ts`, branch própria sobre `b3d77c5`,
sem empilhar specs 016–041 (branches paralelas). Sem módulo prévio na
base. Títulos de PRs abertos não conferidos (`gh` sem auth, como
024–041) — conferência pendente antes de qualquer PR.

**Só estatística descritiva, não regra.** Nenhum valor legal hardcoded.
Amostra, janela, positividade e arredondamento oficiais: gate abaixo.

## Contrato
- Entrada exata `{ valuesCents, rounding }`, sem chave extra/ausente/
  padrão.
- `valuesCents`: 1..1.000 `bigint` **estritamente positivos** (zero ou
  negativo → `RangeError`: recíproco indefinido/sinal ambíguo), teto
  256 bits; duplicados contam; entrada nunca mutada.
- Mecânica: H = n / Σ(1/xᵢ) exata BigInt — soma de recíprocos como
  fração reduzida a cada passo (gcd), teto anti-DoS de 16.384 bits em
  numerador/denominador intermediários (estouro → `RangeError`, nunca
  saturação/aproximação float).
- Saída auditável: média arredondada, fração exata reduzida de H,
  soma de recíprocos reduzida, min/max, contagem. Arredondamento
  (valores > 0): truncate/floor→piso, ceil→teto, half-up empate para
  cima, half-even empate par.
- Malformado lança `TypeError`/`RangeError`; nada corrigido/saturado.

## Fora de escopo
Endpoint, migration, UI, integração; média geométrica/ponderada
harmônica (fatias próprias se uso real exigir; ponderada aritmética
é a 032).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 amostra/janela/exclusões e
tratamento oficial de zero/negativo; V-03 arredondamento oficial;
V-04 tetos no fluxo real; V-05 erro no contexto; V-06 sign-off de
contador.

## Verification
Golden G1–G9 sintéticos. `npm run check`/`npm test` quando houver
`package-lock`/dependências (AGENTS.md).
