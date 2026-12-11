# 017 — Multa e juros de mora (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded: módulo puro
`src/domain/lateCharges.ts` + golden sintéticos `tests/lateCharges.test.ts`.
Complementa a spec 016 (feriados/calendário) e o carnê-leão, que declarou
multa/juros fora de escopo. **Nenhuma alíquota legal está hardcoded**: os
valores reais só entram após o gate V-01..V-07 abaixo.

## Objetivo
Mecânica reproduzível de encargos por atraso — multa diária com teto e
juros (acumulados fornecidos pelo chamador, ex. Selic, ou fixos pro-rata) —
separada da seleção da regra, conforme
`.agents/skills/tax-rule-verification/SKILL.md`.

## Contrato
- Entrada: `principalCents` (centavos inteiros), `daysLate` (inteiro ≥ 0) e
  parâmetros explícitos do chamador em ppm inteiros
  (`fineDailyRatePpm`, `fineCapPpm`, `interest`).
- Multa: `min(fineDailyRatePpm × daysLate, fineCapPpm)`; `fineCapped`
  indica teto excedido (igualdade exata não é "capped").
- Juros: `accumulated` usa a alíquota acumulada apurada pelo chamador em
  fonte oficial (este módulo não busca índice); `fixedProRata` aplica
  `monthlyRatePpm × daysLate / daysPerMonth` (base explícita, padrão 30).
- `daysLate = 0` ⇒ encargos zero, mesmo com juros acumulados informados.
- Arredondamento half-up em centavos via BigInt, sem ponto flutuante.
- Saída: breakdown completo (alíquotas aplicadas, multa, juros, total)
  para auditoria/reprodução histórica com a versão da regra do chamador.
- Parâmetros inválidos (negativos, não inteiros, multa > 100%) lançam erro;
  idem formas malformadas em runtime (input/parameters/interest nulos,
  `kind` desconhecido, NaN/Infinity).
- Encargo ou total acima de `Number.MAX_SAFE_INTEGER` centavos lança erro
  em vez de devolver `number` impreciso.
- No `fixedProRata`, a alíquota aplicada é quantizada em ppm inteiro
  (half-up) antes dos centavos, para o breakdown reproduzir o cálculo.

## Fora de escopo (v1)
- Endpoint, migration, seed, UI e qualquer integração (RFB/Sicalc, BCB).
- Seleção de regra por tributo/regime/período e vigência (effective-dating)
  — fica com o chamador até o gate fechar.
- Qualquer valor real de alíquota, teto ou índice.

## Gate de verificação — V-01..V-07 (pendente, bloqueia valores reais)
Antes de qualquer chamador passar alíquotas reais ou exibir encargos ao
usuário, verificar em fonte oficial e registrar fonte, vigência, perfil do
contribuinte e data de revisão, com revisão de contador:
- V-01: multa de mora federal — alíquota diária e teto (Lei 9.430/1996).
- V-02: juros de mora — índice e forma de acumulação (Selic; Lei
  9.430/1996, CTN art. 161).
- V-03: Simples Nacional/MEI — tratamento próprio (LC 123/2006, Res.
  CGSN 140/2018) vs. regra geral.
- V-04: carnê-leão/IRPF — multa/juros aplicáveis e base de cálculo.
- V-05: contagem de dias de atraso (vencimento em dia não útil — ligar à
  spec 016) e data de início/fim da incidência.
- V-06: arredondamento e truncamento oficiais (conferir contra RFB/Sicalc
  e tabelas BCB) vs. half-up adotado aqui.
- V-07: revisão e sign-off de contador sobre V-01..V-06 antes de produção.

## Verification
Golden sintéticos G1–G13 em `tests/lateCharges.test.ts` (zero dias, abaixo
do teto, teto, fronteira do teto, half-up, pro-rata, entradas inválidas,
precisão em valor grande, principal/taxas/teto zero, fronteiras half-up em
centavos e ppm, extremos de ppm, overflow além de MAX_SAFE_INTEGER,
formas malformadas em runtime). Parâmetros dos testes são inventados e não
representam alíquotas legais. Rodar `npm run check` e `npm test`
(AGENTS.md); dados sempre sintéticos, sem alegação de validação legal.
