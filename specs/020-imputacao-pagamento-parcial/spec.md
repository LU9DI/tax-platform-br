# 020 — Mecânica de imputação de pagamento parcial (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded: módulo puro
`src/domain/paymentImputation.ts` + golden sintéticos
`tests/paymentImputation.test.ts`. Complementa a spec 017 (multa/juros
de mora, que comporiam os componentes do débito), a spec 018
(parcelamento do saldo que restar) e a spec 019 (compensação/restituição
do eventual excesso). **Nenhuma regra legal está hardcoded**: em
particular, **não há ordem de imputação padrão** — a ordem é parâmetro
obrigatório de entrada do chamador, e a ordem oficial só pode ser
escolhida após o gate V-01..V-06 abaixo. Não havia nenhuma mecânica de
imputação no repositório (busca por `imputa|waterfall|paymentImputation`
em `src/`, `specs/`, `tests/` e README sem resultados na base `b3d77c5`)
e a fatia não colide com 017/018/019 (branches paralelas, sem empilhar).

## Objetivo
Waterfall reproduzível e exato de um pagamento (parcial ou integral) em
centavos inteiros sobre os componentes de **um** débito — principal,
multa, juros e outros — separado da seleção da regra de imputação,
conforme `.agents/skills/tax-rule-verification/SKILL.md`. É pré-requisito
de qualquer fluxo futuro de baixa de pagamento parcial, sem antecipar
qual ordem vale, se pagamento parcial é admitido naquele regime, nem
quais efeitos ele produz.

## Contrato
- Entrada: `paymentCents` (centavos inteiros ≥ 0), `components`
  (objeto com chaves opcionais `principalCents`, `fineCents`,
  `interestCents`, `otherCents`, cada uma em centavos inteiros ≥ 0;
  chave ausente vale 0; chave desconhecida lança erro) e `order`
  (**obrigatório**: permutação completa dos quatro componentes
  `"principal" | "fine" | "interest" | "other"`, cada um exatamente uma
  vez — inclusive componentes zerados/ausentes, para a decisão de ordem
  ficar explícita e auditável mesmo quando um componente não existe).
- Waterfall guloso na ordem dada: cada componente recebe
  `min(saldo do pagamento, componentCents)`. Trocar `order` troca a
  alocação; o módulo não prefere nenhuma ordem.
- Invariantes: `allocatedCents + remainingPaymentCents == paymentCents`
  exatamente (sem ponto flutuante, aritmética BigInt); por componente,
  `0 ≤ allocatedCents ≤ componentCents` e
  `allocatedCents + remainingCents == componentCents`;
  `allocatedCents + remainingDebtCents == totalDebtCents`.
- Saída: breakdown para auditoria na ordem de imputação —
  `paymentCents`, `order` (cópia), `totalDebtCents`, `allocatedCents`,
  `remainingPaymentCents` (excesso quando o pagamento supera o débito;
  o destino do excesso — compensação/restituição — é da spec 019 e do
  gate, não desta mecânica), `remainingDebtCents`, `fullySettled` e
  `allocations` (`{ sequence, kind, componentCents, allocatedCents,
  remainingCents, status }`, sequence a partir de 1, status
  `"settled"` | `"partial"` | `"untouched"`; componente de valor zero é
  `"settled"` com alocação 0).
- Pagamento zero é válido: nada é alocado. Débito todo zerado é válido:
  tudo `"settled"` e todo o pagamento vira `remainingPaymentCents`.
- Parâmetros inválidos (negativos, não inteiros, NaN/Infinity, formas
  malformadas em runtime, chave de componente desconhecida, `order`
  ausente/não-array/incompleta/com duplicata/com componente
  desconhecido) lançam erro.
- `paymentCents`/componentes acima de `Number.MAX_SAFE_INTEGER`, ou
  soma dos componentes acima desse limite, lançam erro em vez de
  devolver valores imprecisos.

## Fora de escopo (v1)
- Endpoint, migration, seed, UI e qualquer integração (RFB/e-CAC,
  PGFN, DAS/guia de pagamento).
- Imputação **entre débitos distintos** (vários tributos/períodos): a
  alocação entre débitos é a mecânica da spec 019; aqui é só dentro de
  um débito, entre seus componentes.
- Cálculo dos componentes (multa/juros de mora são da spec 017; índice,
  termo inicial e acumulação são do gate dela).
- Recálculo de encargos futuros sobre o saldo remanescente, efeitos do
  pagamento parcial sobre exigibilidade, prescrição, parcelamento
  (spec 018) ou certidões.
- Destino do excesso (`remainingPaymentCents`): compensação/restituição
  são da spec 019 e do gate dela.
- Qualquer ordem, alíquota, limite ou prazo real.

## Gate de verificação — V-01..V-06 (pendente, bloqueia valores reais)
Antes de qualquer chamador passar valores reais, fixar uma ordem de
imputação ou exibir um resultado ao usuário, verificar em fonte oficial
e registrar fonte, vigência, perfil do contribuinte e data de revisão,
com revisão de contador:
- V-01: ordem oficial de imputação do pagamento entre principal, multa,
  juros e outros encargos no regime aplicável — incluindo verificar se
  e como o CTN art. 163 (imputação de pagamento) e normas específicas
  do ente/regime (federal, Simples Nacional/MEI, estadual/municipal)
  disciplinam a ordem dentro de um débito vs. entre débitos.
- V-02: admissibilidade e efeitos do pagamento parcial naquele regime
  (exigibilidade do saldo, interrupção/suspensão de prazos,
  parcelamento do restante — ligar à spec 018).
- V-03: base de recálculo dos encargos futuros após imputação parcial
  (sobre qual saldo incidem multa/juros seguintes — ligar à spec 017).
- V-04: tratamento do excesso quando o pagamento supera o débito
  (compensação/restituição — ligar à spec 019).
- V-05: imputação proporcional ou rateio obrigatório, se houver, em
  algum regime — o waterfall guloso desta mecânica não a representa;
  se o gate a exigir, é fatia nova, não parâmetro silencioso.
- V-06: revisão e sign-off de contador sobre V-01..V-05 antes de produção.

## Verification
Golden sintéticos G1–G13 em `tests/paymentImputation.test.ts`
(cobertura exata, parcial no meio do waterfall, mesma entrada com
ordens opostas gerando alocações opostas, excesso, pagamento zero,
componentes ausentes/zerados, invariantes nas 24 permutações de ordem,
precisão/overflow perto de `MAX_SAFE_INTEGER`, entradas inválidas,
`order` malformada e formas malformadas). Parâmetros dos testes são
inventados e não representam regras legais — as ordens usadas nos
golden são exemplos de parâmetro, não a ordem oficial. Rodar
`npm run check` e `npm test` (AGENTS.md); dados sempre sintéticos, sem
alegação de validação legal.
