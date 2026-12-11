# 018 — Mecânica de parcelamento (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded: módulo puro
`src/domain/installmentPlan.ts` + golden sintéticos
`tests/installmentPlan.test.ts`. Complementa a spec 017 (multa/juros de
mora, que incidiriam sobre parcela vencida) e a spec 016
(feriados/calendário, que definiria vencimentos). **Nenhuma regra legal
está hardcoded**: número máximo de parcelas, valor mínimo de parcela,
elegibilidade e juros só entram após o gate V-01..V-06 abaixo.

## Objetivo
Divisão reproduzível e exata de um total em centavos inteiros em N
parcelas, separada da seleção da regra de parcelamento, conforme
`.agents/skills/tax-rule-verification/SKILL.md`. Não havia nenhuma
mecânica de parcelamento no repositório; ela é pré-requisito de qualquer
fluxo futuro de parcelamento de débito (federal, Simples/MEI ou outro),
sem antecipar qual regra vale.

## Contrato
- Entrada: `totalCents` (centavos inteiros ≥ 0), `installmentCount`
  (inteiro em [1, 360] — teto de sanidade da mecânica, não regra legal)
  e parâmetros explícitos opcionais do chamador:
  `remainderPlacement` (`"first"` padrão, ou `"last"`) e
  `minInstallmentCents` (piso por parcela, padrão 0).
- Divisão igual: `base = floor(total / count)`; o resto
  (`total - base × count`, sempre `< count`) é distribuído 1 centavo por
  parcela nas primeiras parcelas (`"first"`) ou nas últimas (`"last"`).
- Invariantes: soma das parcelas == `totalCents` exatamente (sem ponto
  flutuante, aritmética BigInt); diferença entre maior e menor parcela
  ≤ 1 centavo; ordem determinística (parcelas maiores primeiro em
  `"first"`, por último em `"last"`).
- Saída: breakdown para auditoria — `totalCents`, `installmentCount`,
  `baseCents`, `remainderCents`, `remainderPlacement` e `installments`
  (`{ sequence, amountCents }`, sequence a partir de 1).
- Se qualquer parcela ficar abaixo de `minInstallmentCents`, lança erro
  (o chamador reduz o número de parcelas ou revisa o piso — o módulo não
  ajusta silenciosamente). Idem total menor que o número de parcelas com
  piso ≥ 1.
- Parâmetros inválidos (negativos, não inteiros, NaN/Infinity, formas
  malformadas em runtime, `remainderPlacement` desconhecido) lançam erro.
- `totalCents` acima de `Number.MAX_SAFE_INTEGER` lança erro em vez de
  devolver parcelas imprecisas.

## Fora de escopo (v1)
- Endpoint, migration, seed, UI e qualquer integração (RFB/e-CAC, PGFN).
- Datas de vencimento e ajuste por dia útil/feriado (spec 016) e encargos
  por atraso de parcela (spec 017).
- Juros sobre o saldo parcelado, amortização (Price/SAC), entrada
  diferenciada e parcelas desiguais ponderadas.
- Seleção de regra por tributo/regime e qualquer valor real de limite,
  piso ou prazo.

## Gate de verificação — V-01..V-06 (pendente, bloqueia valores reais)
Antes de qualquer chamador passar limites reais ou exibir um plano ao
usuário, verificar em fonte oficial e registrar fonte, vigência, perfil
do contribuinte e data de revisão, com revisão de contador:
- V-01: parcelamento federal ordinário — elegibilidade, número máximo de
  parcelas e valor mínimo da parcela (Lei 10.522/2002; IN RFB vigente).
- V-02: Simples Nacional/MEI — parcelamento próprio (LC 123/2006,
  Res. CGSN vigente) vs. regra geral.
- V-03: juros incidentes sobre as parcelas (Selic ou outro índice) e
  forma de acumulação — ligar à spec 017.
- V-04: vencimento das parcelas, ajuste por dia não útil e consequências
  de inadimplência/rescisão do parcelamento — ligar à spec 016.
- V-05: distribuição do resto de centavos e arredondamento oficiais
  (conferir contra RFB/e-CAC) vs. resto nas primeiras parcelas adotado
  aqui como padrão configurável.
- V-06: revisão e sign-off de contador sobre V-01..V-05 antes de produção.

## Verification
Golden sintéticos G1–G12 em `tests/installmentPlan.test.ts` (divisão
exata, resto nas primeiras/últimas, parcela única, total zero, total
menor que o número de parcelas, piso mínimo violado/respeitado na
fronteira, entradas inválidas e formas malformadas, precisão em valor
grande, teto de parcelas). Parâmetros dos testes são inventados e não
representam limites legais. Rodar `npm run check` e `npm test`
(AGENTS.md); dados sempre sintéticos, sem alegação de validação legal.
