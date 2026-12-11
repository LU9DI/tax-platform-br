# 079 — Entropia generalizada GE(2) exata (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/generalizedEntropy2.ts` + golden
`tests/generalizedEntropy2.test.ts`, branch própria sobre `b3d77c5`, sem
empilhar specs 016–078 (branches paralelas; 078 colidiu entre
Wolfson e P90/P10, por isso esta é 079). Títulos de PRs abertos
não conferidos (`gh` sem auth).

**Só estatística descritiva, não regra nem alíquota.**
GE(2) = (1/(2n))·Σ((xᵢ/μ)² − 1) = (n·Σx² − (Σx)²)/(2(Σx)²)
= CV²/2. GE(2) ≥ 0; =0 igualdade; teto (n−1)/2 quando um detém
tudo. Fração exata reduzida, sem float, sem população/renda
hardcoded. GE(0)/GE(1) (logs) ficam fora: irracionais, sem
fração exata.

## Contrato
- Entrada exata `{ valuesCents, scaleDigits, rounding }`, sem chave
  extra/ausente/padrão; `scaleDigits` 0..18; valores bigint ≥ 0,
  teto 256 bits cada; 2..1.000 valores; duplicados contam;
  entrada nunca mutada; soma > 0 (senão GE(2) indefinido).
- Saída auditável: GE(2) reduzido (den > 0) e escalado com
  `isExactScaled`, classificação, CV²=2·GE(2) reduzido, média
  reduzida, soma, soma de quadrados e zeros.
  Arredondamento: truncate/floor→baixo (GE(2) ≥ 0), ceil→cima,
  half-up empate→cima, half-even empate par.
- Malformado lança `TypeError`/`RangeError`.

## Fora de escopo
Endpoint, migration, UI, integração; definição oficial de renda,
ponderação, janelas e população são fatias próprias (gate).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 população/janela/exclusões;
V-03 escala/arredondamento oficiais; V-04 tetos no fluxo real;
V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1–G9 sintéticos (igualdade, [0,100]=1/2, [100,200,300]=1/12,
invariância a ordem/escala, teto (n−1)/2, arredondamentos,
varredura 0≤GE(2)≤(n−1)/2, malformados). `npm run check`/`npm test`
quando houver `package-lock`/dependências (AGENTS.md).
