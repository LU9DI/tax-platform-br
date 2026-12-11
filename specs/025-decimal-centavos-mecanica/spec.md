# 025 — Mecânica pura de conversão centavos <-> string decimal (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded: módulo puro
`src/domain/decimalCents.ts` + golden sintéticos
`tests/decimalCents.test.ts`, em branch própria sobre a base
`b3d77c5`, sem empilhar as specs 016–024 (branches paralelas).
Busca por `parseCents|formatCents|decimalString|Intl.NumberFormat|
toFixed` em `src/`, `specs/`, `tests/` e README na base `b3d77c5`
não encontrou conversão centavos/string existente — só um
`amount.toFixed(2)` float em `src/routes/paymentRoutes.ts` (chave
canônica de pagamento, fora do domínio e com risco de float que
esta mecânica evita). Títulos dos PRs abertos não conferidos nesta
rodada (`gh` sem autenticação, como na spec 024) — conferência
pendente antes de qualquer PR desta fatia.

**Isto é só mecânica de representação, não regra legal nem formato
oficial.** O módulo converte entre centavos inteiros (BigInt) e uma
string decimal canônica com ponto e duas casas, sem float. Ele não
afirma como valor algum deve ser exibido ou aceito em documento,
tela ou integração real (pt-BR usa vírgula e agrupamento; exigência
de casas/símbolo varia por contexto) — qualquer uso tributário real
continua bloqueado pelo gate V-01..V-06 abaixo (fonte oficial +
revisão de contador).

## Objetivo
Entrada/saída monetária exata sem float, separada da seleção da
regra, conforme `.agents/skills/tax-rule-verification/SKILL.md`
(nunca arredondamento silencioso). Pré-requisito de fluxos futuros
que recebam ou exibam valores: hoje o único caminho é `toFixed`
sobre `number`, que perde centavos acima de 2^53 e arredonda sem
declarar modo.

## Contrato
- `formatCentsToDecimal(cents: bigint): string` — canônica: `-` só
  se negativo, parte inteira sem agrupamento e sem zero à esquerda,
  `.`, exatamente duas casas (`123456n -> "1234.56"`, `-5n ->
  "-0.05"`, `0n -> "0.00"`). Sem símbolo de moeda.
- `parseDecimalToCents(text: string): bigint` — gramática estrita:
  sinal `-` opcional; parte inteira `0` ou `[1-9][0-9]*`; fração
  opcional `.` + 1 ou 2 dígitos (`"7.5" = 750n`, exato). Qualquer
  outra coisa lança: vazio/espaços/`+`, vírgula (ambígua: separador
  decimal pt-BR vs. agrupamento), agrupamento de milhar, expoente,
  `.5`, `1.`, zero à esquerda (`"01.00"`), fração com 3+ casas
  (`"1.005"` exigiria arredondar em silêncio) e zero negativo
  (`"-0.00"`, que a forma canônica nunca emite).
- Nenhuma conversão implícita: `number`/`null`/objeto lançam
  `TypeError` nos dois sentidos.
- Invariante: `parse(format(c)) == c` para todo `c` dentro do teto;
  `format(parse(s))` é a forma canônica de `s`.
- Tetos de sanidade: centavos com no máximo 256 bits
  (`MAX_DECIMAL_CENTS_BITS`, mesmo teto das specs 023/024) e string
  de entrada com no máximo 100 caracteres
  (`MAX_DECIMAL_CENTS_TEXT_LENGTH`, barra antes da conversão);
  acima lança `RangeError`/`SyntaxError`.
- Determinístico, sem `Date`/aleatoriedade/locale; não muta entrada.

## Fora de escopo (v1)
- Endpoint, migration, seed, UI e qualquer integração (inclusive
  trocar o `toFixed` de `paymentRoutes.ts` — decisão separada, pois
  muda chave canônica existente).
- Apresentação localizada (vírgula, agrupamento, `R$`), aceitação
  de entrada do usuário em formato pt-BR e casas decimais ≠ 2
  (ex.: valores unitários com mais casas) — tudo do gate; se a fonte
  exigir, estende-se o módulo com parâmetro explícito antes do uso.
- Arredondamento de fração além de centavos (spec 024 cobre modos
  explícitos; aqui fração longa é rejeitada, nunca arredondada).

## Gate de verificação — V-01..V-06 (pendente, bloqueia uso real)
Antes de passar valores reais ou exibir/aceitar valores:
- V-01: contexto e fundamento do formato pretendido (documento,
  tela, integração; norma/fonte oficial se houver).
- V-02: separador decimal e de milhar exigidos/aceitos no contexto
  (ponto canônico basta ou precisa pt-BR?).
- V-03: número de casas decimais exigido e tratamento de fração
  além de centavos (rejeitar vs. arredondar com modo declarado).
- V-04: símbolo de moeda, sinal de negativos/estorno e zero.
- V-05: limites de magnitude do contexto (teto de 256 bits basta?).
- V-06: revisão e sign-off de contador sobre V-01..V-05.

## Verification
Golden sintéticos G1–G8 em `tests/decimalCents.test.ts` (formato
canônico, formas aceitas, round-trip incl. negativos, exatidão além
de `Number` com 2^53+1 e 10^30+1, malformado/ambíguo sem conversão,
teto de bits/comprimento na fronteira, varredura de invariantes).
Valores inventados, sem alegação de validação legal. Rodar
`npm run check`/`npm test` (AGENTS.md) quando o ambiente tiver
`package-lock`/dependências.
