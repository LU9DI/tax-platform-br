# 073 — Índice de concentração do tributo exato (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/concentrationIndex.ts` + golden
`tests/concentrationIndex.test.ts`, branch própria sobre `b3d77c5`,
sem empilhar specs 016–072 (branches paralelas). Títulos de PRs
abertos não conferidos (`gh` sem auth).

**Só estatística descritiva, não regra nem alíquota.**
Ordena por renda e agrupa empates de renda (invariante à ordem de
entrada); curva de concentração do tributo contra a participação
acumulada na população. C = 1 − Σ(Y_i+Y_{i−1})·k_i/(n·T), com
Y_i tributo acumulado do grupo, k_i tamanho do grupo, n total,
T soma do tributo. C > 0 concentrado nas rendas maiores, = 0 igual
per capita, < 0 concentrado nas menores (sinal exato). Difere do
Suits (072), cujo eixo é a renda: tributo proporcional à renda
tem C > 0 quando a renda é desigual. Kakwani = C − Gini(pré) fica
fora desta fatia. Tributo pode exceder a renda da entry e renda
zero é permitida; só a soma do tributo precisa ser > 0. Fração
exata reduzida, sem float. Nenhuma população/tributo hardcoded.

## Contrato
- Entrada exata `{ entries, scaleDigits, rounding }`, sem chave
  extra/ausente/padrão; `scaleDigits` 0..18; cada entry exatamente
  `{ incomeCents, taxCents }` bigint não-negativos, teto 256 bits.
- 1..1.000 entries; duplicados contam; entrada nunca mutada;
  soma de tributo > 0.
- Saída auditável: C reduzido (den > 0) e escalado com
  `isExactScaled`, classificação, somas, grupos por renda com
  contagem. Arredondamento: truncate→zero, floor→−∞, ceil→+∞,
  half-up empate→+∞, half-even empate par.
- Malformado lança `TypeError`/`RangeError`. Nada corrigido/saturado.

## Fora de escopo
Endpoint, migration, UI, integração; definição oficial de
renda/tributo, ponderação, benefícios/transferências, janelas e
população são fatias próprias (gate).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 população/janela/exclusões;
V-03 escala/arredondamento oficiais; V-04 tetos no fluxo real;
V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1–G9 sintéticos (lump sum, extremos ±2/3, proporcional
2/9, empate de renda invariante, tributo > renda/renda zero,
arredondamentos, limites −1 < C < 1, malformados).
`npm run check`/`npm test` quando houver `package-lock`/dependências
(AGENTS.md).
