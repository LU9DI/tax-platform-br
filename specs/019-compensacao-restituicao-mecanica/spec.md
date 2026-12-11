# 019 — Mecânica de compensação/restituição (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded: módulo puro
`src/domain/creditOffset.ts` + golden sintéticos
`tests/creditOffset.test.ts`. Complementa a spec 017 (multa/juros de
mora, que comporiam o valor de cada débito), a spec 018 (parcelamento do
saldo que restar) e a spec 016 (feriados/calendário, que definiria
prazos). **Nenhuma regra legal está hardcoded**: elegibilidade do
crédito, prescrição/decadência, ordem oficial de imputação, atualização
monetária e prazos só entram após o gate V-01..V-06 abaixo. Não havia
nenhuma mecânica de compensação/restituição no repositório (busca por
`compensa|restitui` em `src/`, `specs/`, `tests/` e README sem
resultados) e a fatia não colide com os PRs #38–#53 nem com 016/017/018.

## Objetivo
Alocação reproduzível e exata de um crédito em centavos inteiros contra
uma lista de débitos, separada da seleção da regra de compensação,
conforme `.agents/skills/tax-rule-verification/SKILL.md`. É pré-requisito
de qualquer fluxo futuro de compensação (federal, Simples/MEI ou outro)
e do cálculo do saldo remanescente que poderia virar restituição, sem
antecipar qual regra vale nem se o saldo é restituível.

## Contrato
- Entrada: `creditCents` (centavos inteiros ≥ 0), `debts` (lista de
  `{ id, amountCents }`, `id` string não vazia e único, `amountCents`
  centavos inteiros ≥ 0; no máximo 1.000 débitos — teto de sanidade da
  mecânica, não regra legal) e parâmetros explícitos opcionais do
  chamador: `order` (`"as-given"` padrão, `"smallest-first"` ou
  `"largest-first"`) e `allowPartial` (padrão `true`).
- Alocação gulosa na ordem escolhida: cada débito recebe
  `min(saldo do crédito, amountCents)`. Empates de valor em
  `"smallest-first"`/`"largest-first"` são desempatados pela posição
  original na lista (determinístico). Ordem oficial de imputação é do
  chamador após o gate V-03; para ordem arbitrária, o chamador ordena a
  lista e usa `"as-given"`.
- `allowPartial: false`: débito que o saldo não cobre integralmente é
  pulado (recebe 0) e a alocação continua nos próximos; com `true`
  (padrão), o último débito alcançado pode ficar parcial.
- Invariantes: `allocatedCents + remainingCreditCents == creditCents`
  exatamente (sem ponto flutuante, aritmética BigInt); por débito,
  `0 ≤ allocatedCents ≤ amountCents` e
  `allocatedCents + remainingDebtCents == amountCents`; com
  `allowPartial: false`, cada `allocatedCents` é `0` ou `amountCents`.
- Saída: breakdown para auditoria na ordem de alocação — `creditCents`,
  `order`, `allowPartial`, `totalDebtCents`, `allocatedCents`,
  `remainingCreditCents` (saldo remanescente do crédito),
  `remainingDebtCents` e `allocations` (`{ sequence, id, debtCents,
  allocatedCents, remainingDebtCents, status }`, sequence a partir de 1,
  status `"settled"` | `"partial"` | `"untouched"`; débito de valor zero
  é `"settled"` com alocação 0).
- Lista de débitos vazia é válida: nada é alocado e todo o crédito
  permanece como saldo remanescente. Crédito zero idem, sem alocação.
- Parâmetros inválidos (negativos, não inteiros, NaN/Infinity, `id`
  vazio ou duplicado, formas malformadas em runtime, `order`
  desconhecido, `allowPartial` não booleano) lançam erro.
- `creditCents`/`amountCents` acima de `Number.MAX_SAFE_INTEGER`, ou
  soma dos débitos acima desse limite, lançam erro em vez de devolver
  valores imprecisos.

## Fora de escopo (v1)
- Endpoint, migration, seed, UI e qualquer integração (RFB/e-CAC,
  PER/DCOMP, PGFN).
- Decisão de restituibilidade do saldo remanescente, forma/prazo de
  pagamento da restituição e conta de destino.
- Atualização monetária/juros do crédito ou dos débitos (spec 017 trata
  encargos de mora; índice e acumulação são do gate).
- Prazos, prescrição/decadência e vencimentos (spec 016 trata
  calendário; prazos legais são do gate).
- Seleção de regra por tributo/regime, compensação cruzada entre
  tributos/entes e qualquer valor real de limite ou prazo.

## Gate de verificação — V-01..V-06 (pendente, bloqueia valores reais)
Antes de qualquer chamador passar valores reais, decidir
restituibilidade ou exibir um resultado ao usuário, verificar em fonte
oficial e registrar fonte, vigência, perfil do contribuinte e data de
revisão, com revisão de contador:
- V-01: compensação federal — hipóteses, requisitos e procedimento
  (CTN art. 170; Lei 9.430/1996 art. 74; IN RFB vigente sobre
  restituição/compensação, PER/DCOMP).
- V-02: restituição — hipóteses, prazo para pleitear
  (prescrição/decadência, CTN art. 168) e forma de pagamento.
- V-03: ordem oficial de imputação do crédito entre débitos (por
  vencimento, natureza, ente) vs. ordens configuráveis adotadas aqui.
- V-04: atualização monetária do crédito (Selic ou outro índice) entre
  o pagamento indevido/a maior e a compensação/restituição — ligar à
  spec 017.
- V-05: limites por regime (Simples Nacional/MEI — LC 123/2006, Res.
  CGSN vigente) e compensação cruzada entre tributos previdenciários e
  demais tributos federais.
- V-06: revisão e sign-off de contador sobre V-01..V-05 antes de produção.

## Verification
Golden sintéticos G1–G14 em `tests/creditOffset.test.ts` (cobertura
exata, parcial no último débito, crédito maior que os débitos com saldo
remanescente, crédito zero, lista vazia, ordens smallest/largest com
desempate, `allowPartial: false` pulando débito descoberto, débito zero,
invariantes em várias formas, precisão/overflow perto de
`MAX_SAFE_INTEGER`, teto de débitos, entradas inválidas e formas
malformadas). Parâmetros dos testes são inventados e não representam
regras legais. Rodar `npm run check` e `npm test` (AGENTS.md); dados
sempre sintéticos, sem alegação de validação legal.
