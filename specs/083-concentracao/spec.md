# 083 — Coeficiente de concentração exato (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/concentracao.ts` + golden `tests/concentracao.test.ts`,
branch própria sobre `b3d77c5`, sem empilhar specs 016–082
(branches paralelas). Títulos de PRs abertos não conferidos
(`gh` sem auth).

**Só estatística descritiva, não regra nem alíquota.**
C do tributo ordenado pela renda pré: pares por `preCents` asc
(empate: `taxCents` asc, determinístico),
C = 2·Σ(posto·tributo)/(n·Σtributo) − (n+1)/n.
C > 0 concentrado nos de maior renda pré; C = 0 igual por pessoa;
C < 0 concentrado nos de menor renda pré. Devolve também G_pre e
Kakwani K = C − G_pre para conferência. Fração reduzida, sem
float, sem população/renda hardcoded.

## Contrato
- Entrada exata `{ preCents, taxCents, scaleDigits, rounding }`,
  sem chave extra/ausente/padrão; `scaleDigits` 0..18; arrays do
  mesmo tamanho, 2..1.000 valores; valores bigint ≥ 0, teto
  256 bits cada; somas pré/tributo > 0; entrada nunca mutada.
- Saída auditável: C reduzido (den > 0, pode ser negativo) e
  escalado com `isExactScaled`, classificação
  positive/zero/negative, G_pre e K reduzidos, somas e contagem.
  Arredondamento com sinal: truncate→zero, floor→baixo,
  ceil→cima, half-up empate→cima (+∞), half-even empate par.
- Malformado lança `TypeError`/`RangeError`.

## Fora de escopo
Endpoint, migration, UI, integração; definição oficial de renda
pré/tributo, ponderação, tratamento de empates oficial, janelas
e população são fatias próprias (gate).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 população/janela/exclusões;
V-03 escala/arredondamento oficiais; V-04 tetos no fluxo real;
V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1–G9 sintéticos (concentrado no mais rico/pobre, igual
por pessoa, proporcional ⇒ C=G_pre e K=0, permutação de pares,
empate determinístico, arredondamentos com sinal, varredura
K=C−G_pre e |C|<1, malformados). `npm run check`/`npm test`
quando houver `package-lock`/dependências (AGENTS.md).
