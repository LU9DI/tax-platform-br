# 069 — Índice de Kakwani exato de progressividade (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/kakwani.ts` + golden `tests/kakwani.test.ts`, branch
própria sobre `b3d77c5`, sem empilhar specs 016–068 (branches
paralelas). Títulos de PRs abertos não conferidos (`gh` sem auth).

**Só estatística descritiva, não regra nem alíquota.** K = C − G:
C = coeficiente de concentração do tributo ordenado pela renda,
G = Gini da renda. K > 0 progressivo, K = 0 proporcional,
K < 0 regressivo (classificação pelo sinal exato). Empates de
renda usam posto médio do grupo — ordem arbitrária entre iguais
não muda o resultado (G4). Nenhuma população/tributo/janela
hardcoded; somas de renda e de tributo devem ser > 0 (senão
indefinido, erro). Frações exatas reduzidas, sem float.

## Contrato
- Entrada exata `{ entries, scaleDigits, rounding }`, sem chave
  extra/ausente/padrão; `scaleDigits` 0..18; cada entry exatamente
  `{ incomeCents, taxCents }` bigint não-negativos, teto 256 bits.
- 1..1.000 entries; duplicados contam; entrada nunca mutada.
- Saída auditável: K reduzido (denominador > 0) e escalado com
  `isExactScaled`, C e G reduzidos, classificação, alíquota
  efetiva agregada Σtributo/Σrenda reduzida, somas, entries
  ordenadas por renda, contagem. Arredondamento com sinal:
  truncate→zero, floor→−∞, ceil→+∞, half-up empate→+∞,
  half-even empate par.
- Malformado lança `TypeError`/`RangeError`. Nada corrigido/saturado.

## Fora de escopo
Endpoint, migration, UI, integração; definição oficial de
renda/tributo, ponderação, janelas e população são fatias
próprias (gate). Reranking pós-tributo (Reynolds–Smolensky) é
fatia separada.

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 população/janela/exclusões;
V-03 escala/arredondamento oficiais; V-04 tetos no fluxo real;
V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1–G9 sintéticos (inclui posto médio em empate G4 e
conferência direta em G7).
`npm run check`/`npm test` quando houver `package-lock`/dependências
(AGENTS.md).
