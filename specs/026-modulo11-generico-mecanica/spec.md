# 026 — Mecânica pura de dígito verificador módulo 11 genérico parametrizado (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded: módulo puro
`src/domain/mod11CheckDigit.ts` + golden sintéticos
`tests/mod11CheckDigit.test.ts`, em branch própria sobre a base
`b3d77c5`, sem empilhar as specs 016–025 (branches paralelas).
Busca por `modulo ?11|mod ?11|digito verificador|check.?digit` em
`src/`, `tests/` e `specs/` na base `b3d77c5` não encontrou
mecânica de dígito verificador existente. Títulos dos PRs abertos
não conferidos nesta rodada (`gh` sem autenticação, como nas specs
024/025) — conferência pendente antes de qualquer PR desta fatia.
A alternativa sugerida (split igualitário de centavos) foi descartada
por colidir conceitualmente com a spec 018 (parcelamento) e a 023
(rateio por maior resto, do qual o split igual é caso particular).

**Isto é só mecânica aritmética, não validação de documento algum.**
O módulo calcula/confere um dígito verificador módulo 11 com pesos,
direção e mapeamento de resto **todos fornecidos pelo chamador, sem
padrão**. Ele não afirma que CPF, CNPJ, boleto, código de barras ou
qualquer outro identificador use estes parâmetros — cada documento
tem regra própria (pesos, exceções, dígitos repetidos, formato) e
qualquer uso tributário/documental real continua bloqueado pelo
gate V-01..V-06 abaixo (fonte oficial + revisão de contador).

## Objetivo
Pré-requisito mecânico reutilizável e exato (BigInt, sem float) para
fluxos futuros que precisem conferir dígito verificador, separado da
seleção da regra do documento, conforme
`.agents/skills/tax-rule-verification/SKILL.md`. Sem isso, cada uso
reinventaria soma ponderada com `number` e mapeamento de resto
implícito — exatamente onde as variantes de módulo 11 divergem
(resto 0/1/10 têm tratamentos diferentes conforme a regra).

## Contrato
- `computeMod11CheckDigit(input)` — entrada obrigatória, sem padrão:
  - `digits: string` — só `[0-9]+`, zeros à esquerda significativos
    e preservados; vazio, separadores (`.`/`-`/`/`/espaço), sinal,
    letras e dígitos Unicode lançam `SyntaxError`; não-string lança
    `TypeError`. Teto de sanidade `MAX_MOD11_DIGITS_LENGTH = 1000`.
  - `minWeight`/`maxWeight: bigint` — ciclo de pesos
    `minWeight, minWeight+1, …, maxWeight, minWeight, …`, com
    `1 <= minWeight <= maxWeight <= MAX_MOD11_WEIGHT (10_000)`;
    fora disso `RangeError`; não-`bigint` `TypeError` (sem conversão
    implícita de `number`).
  - `direction: "right-to-left" | "left-to-right"` — de qual ponta o
    ciclo de pesos começa (o peso `minWeight` cai no dígito dessa
    ponta). Outro valor lança `TypeError`.
  - `mapping` — como o resto `r = soma mod 11` vira dígito 0–9,
    obrigatório e explícito:
    - `"complement-zero-if-ten-plus"`: `d = 11 - r`; `d >= 10` → 0.
    - `"complement-one-if-out-of-range"`: `d = 11 - r`;
      `d` fora de 1–9 (r = 0 ou 1) → 1.
    - `"remainder-zero-if-ten"`: `d = r`; `r = 10` → 0.
    Outro valor lança `TypeError`.
  - Retorna `{ weightedSum: bigint, remainder: bigint,
    checkDigit: number }` (dígito 0–9), para o chamador auditar a
    soma e o resto, não só o dígito final.
- `appendMod11CheckDigit(input): string` — `digits` + dígito
  calculado, preservando zeros à esquerda.
- `verifyMod11CheckDigit(input & { checkDigit: number }): boolean`
  — `true` sse o dígito fornecido (inteiro 0–9; fora disso
  `RangeError`, não-inteiro/não-`number` `TypeError`) é o calculado.
  Entrada malformada lança como em `compute…` — nunca vira `false`
  silencioso, para não mascarar erro de formato como "inválido".
- Determinístico, sem `Date`/aleatoriedade/locale; não muta a
  entrada; soma ponderada em BigInt (exata para o teto de dígitos).

## Fora de escopo (v1)
- Endpoint, migration, seed, UI e qualquer integração.
- Regra de documento específico (CPF/CNPJ/boleto/etc.): pesos,
  mapeamento, rejeição de dígitos repetidos, máscara/formato e
  quantidade de dígitos verificadores são do gate; se a fonte
  oficial exigir variante fora dos três mapeamentos, estende-se o
  módulo com parâmetro explícito antes do uso — nunca por padrão.
- Módulo 10, Luhn e outros esquemas de verificação.

## Gate de verificação — V-01..V-06 (pendente, bloqueia uso real)
Antes de validar/gerar identificador real algum:
- V-01: documento/identificador alvo e fundamento (norma/fonte
  oficial que define o dígito verificador dele).
- V-02: pesos exatos da fonte (ciclo, direção, reinício) conferidos
  contra exemplos oficiais, não contra memória de implementação.
- V-03: mapeamento de resto da fonte, em especial restos 0, 1 e 10,
  e se ele é um dos três mapeamentos ou exige extensão explícita.
- V-04: regras além do dígito (comprimento fixo, dígitos repetidos,
  máscara/separadores aceitos, letras em identificador alfanumérico).
- V-05: comportamento de erro no contexto (rejeitar vs. sinalizar) e
  limites de magnitude (tetos de sanidade bastam?).
- V-06: revisão e sign-off de contador sobre V-01..V-05.

## Verification
Golden sintéticos G1–G8 em `tests/mod11CheckDigit.test.ts` (soma/
resto/dígito nas duas direções, volta do ciclo de pesos, os três
mapeamentos nos restos de fronteira 0/1/10, append/verify, zeros à
esquerda, malformado sem conversão, tetos na fronteira, varredura
de invariantes). Valores inventados, sem alegação de validação de
documento. Rodar `npm run check`/`npm test` (AGENTS.md) quando o
ambiente tiver `package-lock`/dependências.
