# 068 — Déficit agregado de pobreza exato (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/povertyDeficit.ts` + golden
`tests/povertyDeficit.test.ts`, branch própria sobre
`b3d77c5`, sem empilhar specs 016–067 (branches paralelas).
Títulos de PRs abertos não conferidos (`gh` sem auth).

**Só estatística descritiva, não regra nem programa.** Déficit =
Σ_{xi<z} (z−xi) em centavos — custo mínimo de erradicação sob
transferência perfeita (sem vazamento/custo administrativo, que
não são modelados), z explícita do chamador — nenhuma
linha/população/janela hardcoded. xi = z não conta como abaixo.
Valores não-negativos (renda em centavos); negativo é erro, não
corrigido. Razões exatas reduzidas, sem float. q = 0 ⇒ déficit 0;
todos em zero ⇒ déficit = n·z e razão = 1. Limite conhecido:
insensível à distribuição entre os pobres (Sen 066/SST 067
distinguem) — registrado em G9, não escondido.

## Contrato
- Entrada exata `{ valuesCents, povertyLineCents, scaleDigits,
  rounding }`, sem chave extra/ausente/padrão; `scaleDigits` 0..18.
- Série de 1..1.000 `bigint` não-negativos, teto 256 bits;
  `povertyLineCents` bigint > 0, mesmo teto; duplicados contam;
  entrada nunca mutada.
- Saída auditável: déficit em centavos, razão déficit/(n·z)
  reduzida e escalada com `isExactScaled`, déficit per capita e
  por pessoa abaixo (este `null` se q = 0), H/I reduzidos
  (I `null` se q = 0), déficit/soma (`null` se soma = 0),
  contagens, soma dos abaixo, soma, ordenados, min/max.
  Arredondamento: truncate/floor→baixo, ceil→cima,
  half-up empate p/ cima, half-even empate par (razão ≥ 0).
- Malformado lança `TypeError`/`RangeError`. Nada corrigido/saturado.

## Fora de escopo
Endpoint, migration, UI, integração; linha oficial, ponderação,
janelas, população e desenho/custo real de transferência são
fatias próprias (gate).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 população/janela/exclusões;
V-03 escala/arredondamento oficiais; V-04 tetos no fluxo real;
V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1–G9 sintéticos (inclui conferência direta em G7 e
insensibilidade distributiva em G9).
`npm run check`/`npm test` quando houver `package-lock`/dependências
(AGENTS.md).
