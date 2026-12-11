# 021 — Mecânica de correção monetária por série de fatores (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded: módulo puro
`src/domain/monetaryCorrection.ts` + golden sintéticos
`tests/monetaryCorrection.test.ts`. Complementa a spec 017 (multa/juros
de mora, cuja base pode ou não ser o valor corrigido), a spec 018
(parcelamento), a spec 019 (compensação/restituição) e a spec 020
(imputação de pagamento parcial). **Nenhum índice, taxa ou série
oficial está hardcoded nem é buscado**: a série de fatores por período
é parâmetro obrigatório de entrada do chamador, e a série real só pode
ser fornecida após o gate V-01..V-07 abaixo. Não havia nenhuma mecânica
de correção monetária no repositório (busca por
`monetaryCorrection|correcao.monetaria|correção monetária` em `src/`,
`specs/`, `tests/` e README sem resultados na base `b3d77c5`) e a fatia
não colide com 016–020 (branches paralelas, sem empilhar).

## Objetivo
Composição reproduzível e exata de uma série de fatores de correção
por período sobre um valor em centavos inteiros, separada da seleção
do índice/regra, conforme
`.agents/skills/tax-rule-verification/SKILL.md`. É pré-requisito de
qualquer fluxo futuro que precise atualizar um valor entre duas datas,
sem antecipar qual índice vale, qual o termo inicial/final, nem se
deflação pode reduzir o valor.

## Contrato
- Entrada: `principalCents` (centavos inteiros ≥ 0), `periods` (série
  ordenada de fatores `{ numerator, denominator }`, inteiros ≥ 1;
  fator = `numerator/denominator`, exato, sem ponto flutuante),
  `rounding` (**obrigatório, sem padrão**: `"half-up"` | `"half-even"` |
  `"truncate"` | `"ceil"`) e `roundingStage` (**obrigatório, sem
  padrão**: `"final"` compõe todos os fatores como fração exata
  reduzida e arredonda uma única vez no fim; `"per-period"` arredonda
  o saldo em centavos ao fim de cada período). Os dois estágios podem
  diferir em centavos — qual vale é decisão do gate V-04, não padrão
  silencioso do módulo.
- Fator > 1 corrige para cima, = 1 é neutro, < 1 é deflação no
  período: a mecânica aplica o fator fornecido e o resultado pode ser
  menor que o principal (`correctionCents` negativo). Se a regra real
  admite redução, impõe piso ou trava o fator em 1 é do gate V-03.
- Série vazia é identidade. Principal zero é válido e permanece zero
  sob qualquer série válida. A série inteira é validada antes do
  cálculo: período malformado lança erro mesmo com principal zero.
- Saída: breakdown para auditoria — `principalCents`,
  `periodsApplied`, `rounding`, `roundingStage`, `correctedCents`,
  `correctionCents` (= `correctedCents - principalCents`, pode ser
  negativo) e `steps` (`{ sequence, numerator, denominator,
  balanceAfterCents }`, sequence a partir de 1;
  `balanceAfterCents` é o saldo após o período em `"per-period"` e
  `null` em `"final"`, onde não existe saldo intermediário em
  centavos). Principal + série + rounding + roundingStage reproduzem
  o resultado exatamente.
- Aritmética BigInt de ponta a ponta (centavos e fração composta com
  cancelamento cruzado via gcd em `"final"`): nenhum float participa.
- Parâmetros inválidos (negativos, não inteiros, NaN/Infinity, fator
  com numerador/denominador < 1, formas malformadas em runtime, campo
  desconhecido na entrada ou num período, `rounding`/`roundingStage`
  ausente ou desconhecido) lançam erro.
- Overflow lança erro em vez de devolver centavos imprecisos:
  `principalCents`/numerador/denominador acima de
  `Number.MAX_SAFE_INTEGER`, valor corrigido acima desse limite e, em
  `"per-period"`, saldo intermediário acima dele. Em `"final"`, um
  pico intermediário que cancela exatamente com fatores seguintes não
  é overflow (a composição é fracionária até o fim).
- Tetos de sanidade (não são regra legal): no máximo 1.200 períodos
  (100 anos mensais) e fração exata composta de no máximo 16.384 bits
  por numerador/denominador reduzido; estourar lança erro.

## Fora de escopo (v1)
- Endpoint, migration, seed, UI e qualquer integração ou busca de
  série (fonte oficial, tabela de índices, calendário de divulgação).
- Seleção do índice e montagem da série a partir de datas: converter
  (data inicial, data final) em períodos/fatores — inclusive mês
  parcial/pro-rata — é do chamador após o gate.
- Cálculo de multa/juros sobre o valor corrigido (spec 017), efeitos
  sobre parcelamento (018), compensação/restituição (019) e imputação
  (020).
- Qualquer índice, taxa, piso, teto ou prazo real.

## Gate de verificação — V-01..V-07 (pendente, bloqueia valores reais)
Antes de qualquer chamador passar uma série real, fixar um índice ou
exibir um resultado ao usuário, verificar em fonte oficial e registrar
fonte, vigência, perfil do contribuinte, versão da série e data de
revisão, com revisão de contador:
- V-01: índice oficial aplicável ao regime/ente (qual índice, qual
  série, fonte primária, periodicidade e calendário de divulgação) —
  sem presumir que o índice de um regime vale para outro.
- V-02: termo inicial e final da correção, períodos incluídos/
  excluídos nas pontas e tratamento de período parcial (pro-rata,
  mês fechado, defasagem de divulgação).
- V-03: deflação — se fator < 1 pode reduzir o valor, se há piso
  (ex.: não reduzir abaixo do principal) ou trava por período, e como
  isso interage com séries mistas (alta e baixa).
- V-04: arredondamento oficial — modo (`half-up` etc.), etapa (por
  período vs. só no final) e casas/fator acumulado truncado, se a
  fonte publica fator acumulado com precisão limitada em vez de
  fatores por período.
- V-05: interação com multa/juros de mora (spec 017): sobre qual base
  incidem, ordem de aplicação correção × encargos e se algum encargo
  já embute correção (risco de dupla contagem).
- V-06: vigência e reprodutibilidade histórica — revisões da série,
  troca de índice no tempo, regra de transição e como reproduzir um
  cálculo passado com a versão então vigente.
- V-07: revisão e sign-off de contador sobre V-01..V-06 antes de
  produção.

## Verification
Golden sintéticos G1–G13 em `tests/monetaryCorrection.test.ts`
(identidade com série vazia/fator neutro, um período, composição
exata igual ao fator composto único, deflação e fator inverso, modos
de arredondamento em meio exato/abaixo/acima, estágio final vs.
por período divergindo em centavos, principal zero, precisão e
cancelamento perto de `MAX_SAFE_INTEGER`, overflow e teto da fração
exata, entradas numéricas inválidas, formas malformadas sem padrão
implícito, teto de 1.200 períodos e invariantes em varredura de
formas × modos × estágios). Parâmetros dos testes são inventados e
não representam índices nem regras legais. Rodar `npm run check` e
`npm test` (AGENTS.md); dados sempre sintéticos, sem alegação de
validação legal.
