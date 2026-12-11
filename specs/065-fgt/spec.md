# 065 — Índice FGT exato (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/fosterGreerThorbecke.ts` + golden
`tests/fosterGreerThorbecke.test.ts`, branch própria sobre `b3d77c5`,
sem empilhar specs 016–064 (branches paralelas).
Títulos de PRs abertos não conferidos (`gh` sem auth, como 024–064).

**Só estatística descritiva, não regra.** FGT(alpha) =
(1/n)·Σ_{xi<z} ((z−xi)/z)^alpha, racional exato reduzido, sem float.
alpha ∈ {0,1,2} explícito (0=incidência, 1=hiato médio,
2=hiato quadrático/severidade) e linha z explícita do chamador —
nenhuma linha, população ou janela hardcoded. xi = z não conta
como abaixo. Valores não-negativos (renda em centavos); negativo
é erro, não corrigido. Linha/população oficiais: gate.

## Contrato
- Entrada exata `{ valuesCents, povertyLineCents, alpha,
  scaleDigits, rounding }`, sem chave extra/ausente/padrão;
  `scaleDigits` 0..18.
- Série de 1..1.000 `bigint` não-negativos, teto 256 bits;
  `povertyLineCents` bigint > 0, mesmo teto; duplicados contam;
  entrada nunca mutada.
- Saída auditável: FGT reduzido, escalado com `isExactScaled`,
  contagens abaixo/na-ou-acima, soma dos hiatos e dos hiatos²,
  soma, ordenados, min/max.
  Arredondamento: truncate/floor→baixo, ceil→cima, half-up empate
  p/ cima, half-even empate par (FGT ≥ 0 sempre).
- Malformado lança `TypeError`/`RangeError`. Nada corrigido/saturado.

## Fora de escopo
Endpoint, migration, UI, integração; linha oficial, ponderação,
janelas e população oficiais são fatias próprias (gate).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 população/janela/exclusões;
V-03 escala/arredondamento oficiais; V-04 tetos no fluxo real;
V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1–G9 sintéticos (inclui conferência direta da fórmula
racional em G7).
`npm run check`/`npm test` quando houver `package-lock`/dependências
(AGENTS.md).
