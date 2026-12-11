# 057 — Mecânica pura do HHI exato (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded:
`src/domain/hhi.ts` + golden `tests/hhi.test.ts`, branch própria
sobre `b3d77c5`, sem empilhar specs 016–056 (branches paralelas).
Títulos de PRs abertos não conferidos (`gh` sem auth, como 024–056).

**Só estatística descritiva, não regra.** Nenhum limiar legal/de
concentração hardcoded. Série não-negativa, soma S>0, participações
si=xi/S: H = Σ si² = Σxi²/S² ∈ [1/n,1], racional exato.
Normalizado `kind="normalized"`: H* = (H−1/n)/(1−1/n)
= (n·Σxi²−S²)/((n−1)·S²) ∈ [0,1], exige n≥2. Número efetivo
1/H = S²/Σxi² ∈ [1,n] auditável. População, janela, tipo, escala
e arredondamento oficiais: gate. Difere de Gini (055) e Hoover
(056): aqui concentração por quadrados das participações.

## Contrato
- Entrada exata `{ valuesCents, kind, scaleDigits, rounding }`, sem
  chave extra/ausente/padrão; `kind` = `raw|normalized`,
  `scaleDigits` inteiro 0..18.
- Série de 1..1.000 `bigint` não-negativos (normalizado exige ≥2),
  teto 256 bits; duplicados/zeros contam; entrada nunca mutada
  (ordenação sobre cópia). Soma zero lança `RangeError` (indefinido);
  negativo lança `RangeError` (fora do domínio).
- Saída auditável: HHI escalado, `isExactScaled`, racional reduzido
  do tipo pedido e o bruto, número efetivo reduzido, maior
  participação reduzida, média reduzida, soma, Σxi², série ordenada,
  min/max, contagem. Arredondamento: truncate/floor→baixo,
  ceil→cima, half-up empate p/ cima, half-even empate par.
- Malformado lança `TypeError`/`RangeError`; nada corrigido/saturado.

## Fora de escopo
Endpoint, migration, UI, integração; HHI ponderado, por grupos ou
com limiares de classificação são fatias próprias (gate).

## Gate V-01..V-06 (pendente, bloqueia uso real)
V-01 fluxo/fundamento oficial; V-02 população/janela/exclusões;
V-03 tipo/escala/arredondamento oficiais; V-04 tetos no fluxo real;
V-05 erro no contexto; V-06 sign-off de contador.

## Verification
Golden G1–G9 sintéticos. `npm run check`/`npm test` quando houver
`package-lock`/dependências (AGENTS.md).
