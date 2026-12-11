# 066 — Índice de Sen exato (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/senIndex.ts` + golden `tests/senIndex.test.ts`,
branch própria sobre `b3d77c5`, sem empilhar specs 016–065
(branches paralelas). Títulos de PRs abertos não conferidos
(`gh` sem auth, como 024–065).

**Só estatística descritiva, não regra.** Sen = H·[I + (1−I)·Gp],
racional exato reduzido, sem float: H = q/n (incidência abaixo da
linha z), I = hiato médio relativo dos q abaixo, Gp = Gini entre
os abaixo. Linha z explícita do chamador — nenhuma linha,
população ou janela hardcoded. xi = z não conta como abaixo.
Valores não-negativos (renda em centavos); negativo é erro, não
corrigido. Linha/população oficiais: gate.
Forma fechada usada (equivalente, válida também com soma dos
abaixo = 0): Sen = [q²z + 2W − (2q+1)S] / (n·q·z), com
S = soma dos abaixo e W = Σ posto·xi dos abaixo ordenados
(postos 1..q). q = 0 ⇒ Sen = 0.

## Contrato
- Entrada exata `{ valuesCents, povertyLineCents, scaleDigits,
  rounding }`, sem chave extra/ausente/padrão; `scaleDigits` 0..18.
- Série de 1..1.000 `bigint` não-negativos, teto 256 bits;
  `povertyLineCents` bigint > 0, mesmo teto; duplicados contam;
  entrada nunca mutada.
- Saída auditável: Sen reduzido, escalado com `isExactScaled`,
  H/I/Gp reduzidos (I e Gp `null` quando indefinidos: q = 0;
  Gp também `null` se S = 0), contagens, S, W, soma dos hiatos,
  soma, ordenados, min/max.
  Arredondamento: truncate/floor→baixo, ceil→cima, half-up empate
  p/ cima, half-even empate par (Sen ≥ 0 sempre).
- Malformado lança `TypeError`/`RangeError`. Nada corrigido/saturado.

## Fora de escopo
Endpoint, migration, UI, integração; linha oficial, ponderação,
janelas e população oficiais são fatias próprias (gate).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 população/janela/exclusões;
V-03 escala/arredondamento oficiais; V-04 tetos no fluxo real;
V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1–G9 sintéticos (inclui conferência direta
H·[I+(1−I)·Gp] em G7).
`npm run check`/`npm test` quando houver `package-lock`/dependências
(AGENTS.md).
