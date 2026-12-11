# 087 — Polarização Esteban–Ray (α=1) exata (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/polarizacao.ts` + golden `tests/polarizacao.test.ts`,
branch própria sobre `b3d77c5`, sem empilhar specs 016–086
(branches paralelas). Títulos de PRs abertos não conferidos
(`gh` sem auth).

**Só estatística descritiva, não regra nem alíquota.**
Grupos i com contagem n_i e valor y_i, N=Σn_i, S=Σn_i·y_i, μ=S/N:
P = (1/μ)·Σ_iΣ_j (n_i/N)²(n_j/N)|y_i−y_j| = T/(N²·S),
T=Σ_iΣ_j n_i²n_j|y_i−y_j|. α=1 fixo por ser o caso exato racional
(α fracionário exigiria float). P=0 sem alienação entre grupos;
fundir grupos de mesmo valor eleva P (identificação), por isso
grupos de mesmo valor **não** são fundidos: a partição dada faz
parte da definição. Fração reduzida, sem float, sem
população/renda hardcoded.

## Contrato
- Entrada exata `{ groups, scaleDigits, rounding }`, sem chave
  extra/ausente/padrão; `scaleDigits` 0..18; 1..1.000 grupos,
  cada um exatamente `{count, valueCents}` com bigint, count ≥ 1
  (teto 64 bits), valueCents ≥ 0 (teto 256 bits); soma ponderada
  > 0; entrada nunca mutada.
- Saída auditável: P reduzido (den > 0) e escalado com
  `isExactScaled`, classificação zero/positive, T não reduzido,
  N, S e μ reduzido. Arredondamento obrigatório sem padrão
  (P ≥ 0: floor=truncate, ceil, half-up, half-even).
- Malformado lança `TypeError`/`RangeError`.

## Fora de escopo
Endpoint, migration, UI, integração; α≠1, definição oficial de
grupos/renda, ponderação e janelas são fatias próprias (gate).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 população/janela/exclusões;
V-03 escala/arredondamento oficiais; V-04 tetos no fluxo real;
V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1–G9 sintéticos (grupo único, iguais, assimétrico,
escala, identificação, arredondamento, identidade P·N²·S=T e
permutação, malformados). `npm run check`/`npm test` quando
houver `package-lock`/dependências (AGENTS.md).
