# 023 — Mecânica pura de rateio proporcional por maior resto (módulo puro)

## Status
Implementado 2026-12-11 como fatia bounded: módulo puro
`src/domain/largestRemainderApportionment.ts` + golden sintéticos
`tests/largestRemainderApportionment.test.ts`, em branch própria
sobre a base `b3d77c5`, sem empilhar as specs 016–022 (branches
paralelas). Busca por `rateio|largest remainder|maior resto|apportion`
em `src/`, `specs/`, `tests/` e README na base `b3d77c5` não encontrou
mecânica de rateio existente. Títulos dos PRs abertos #38–#53 não
puderam ser conferidos nesta rodada (`gh` sem autenticação no
ambiente) — a conferência de títulos fica pendente para antes de
qualquer PR desta fatia, para descartar colisão com trabalho já aberto.

**Isto é só mecânica aritmética, não regra legal.** O módulo divide um
total inteiro proporcionalmente a pesos fornecidos pelo chamador pelo
método do maior resto (largest remainder). Ele não afirma que algum
tributo, ente, repartição de receita, partilha ou rateio oficial deva
usar este método, estes pesos ou este desempate — qualquer uso
tributário real continua bloqueado pelo gate V-01..V-07 abaixo (fonte
oficial + revisão de contador) antes de passar parâmetros reais ou
exibir valores ao usuário.

## Objetivo
Ratear um valor em centavos entre parcelas proporcionais a pesos, de
forma determinística, exata e reproduzível, separada da seleção da
regra, conforme `.agents/skills/tax-rule-verification/SKILL.md`. É
pré-requisito de qualquer fluxo futuro que precise repartir um total
inteiro sem perder nem criar centavos (a soma das parcelas é
exatamente o total), sem antecipar qual critério vale: método de
arredondamento da repartição, pesos aplicáveis e desempate são
decisões do gate V-01..V-07, não padrões silenciosos do módulo.

## Contrato
- Entrada, **tudo obrigatório e sem padrão**: `totalCents` (total a
  ratear, `bigint` ≥ 0, em centavos inteiros), `weights` (pesos
  inteiros adimensionais `bigint` ≥ 0, um por parcela, na ordem de
  entrada; pelo menos uma parcela e soma > 0) e `tieBreak`
  (`"input-order"` em empate de restos vence a parcela que aparece
  antes | `"reverse-input-order"` vence a que aparece depois).
  Nenhuma conversão implícita: `number`, `string`, `null` etc. lançam
  erro — quem chama converte explicitamente, sem float no caminho.
- Método (maior resto): a quota exata da parcela `i` é a fração
  `totalCents * weights[i] / soma(weights)`, em BigInt, sem
  arredondamento intermediário. Cada parcela recebe o piso da quota;
  os centavos restantes (`totalCents − soma dos pisos`, sempre
  `0 ≤ restantes < nº de parcelas`) vão um por parcela para os
  maiores restos fracionários. Como todas as quotas têm o mesmo
  denominador (a soma dos pesos), os restos são comparados pelo
  numerador `quotaNumerador mod soma(weights)`, exatamente, sem
  float. Empate de restos é resolvido só pelo `tieBreak` fornecido;
  resto estritamente maior sempre vence, nos dois modos.
- Invariantes: soma das parcelas == `totalCents` exata; cada parcela
  é piso ou piso + 1; peso zero recebe exatamente 0 e nunca recebe
  centavo extra (os restantes são menos que o nº de parcelas com
  resto positivo); total zero rateia zero para todas; escalar todos
  os pesos pelo mesmo fator não muda os valores (só a representação
  da fração da quota). Determinístico: mesma entrada, mesmo
  resultado, em qualquer máquina — sem `Date`, sem aleatoriedade,
  sem float.
- Saída: breakdown auditável — eco da entrada (`totalCents`,
  `weights` em cópia, `tieBreak`), `totalWeight` (soma dos pesos,
  denominador comum), `distributedExtraCents` (centavos distribuídos
  pelo maior resto) e, por parcela na ordem de entrada: `index`,
  `weight`, quota exata (`quotaNumerator`/`quotaDenominator`),
  `floorCents`, resto fracionário
  (`remainderNumerator`/`remainderDenominator`), `remainderRank`
  (posição 1-based na ordem de distribuição dos extras),
  `receivedExtraCent` e `amountCents` final. Entrada + breakdown
  reproduzem o resultado exatamente; a entrada não é mutada.
- Parâmetros inválidos lançam erro explícito, nunca normalizam:
  entrada não-objeto, campo desconhecido, `totalCents` negativo ou
  não-`bigint`, `weights` ausente/não-array/vazio, peso
  negativo/não-`bigint`/buraco em array esparso, soma de pesos zero
  (quota 0/0 indefinida — lança mesmo com total zero, em vez de
  inventar parcelas zeradas sem quota auditável) e `tieBreak`
  ausente ou desconhecido.
- Tetos de sanidade (não são regra legal): no máximo 10.000 parcelas
  (`MAX_APPORTIONMENT_SHARES`) e `totalCents`/cada peso com no máximo
  256 bits (`MAX_APPORTIONMENT_BITS`) — o produto
  `totalCents * weight` fica abaixo de 512 bits, exato em BigInt e
  longe de custo patológico ou breakdown ilimitado.

## Fora de escopo (v1)
- Endpoint, migration, seed, UI e qualquer integração.
- Seleção da regra: se algum rateio real usa maior resto (vs.
  arredondamento por parcela, maior divisor, truncamento com ajuste
  numa parcela específica etc.), quais pesos valem (base de cálculo,
  população, valor adicionado, participação societária...), qual
  desempate o critério oficial manda, tratamento de parcela com piso
  mínimo/máximo, valores negativos (estorno/compensação — ver specs
  019/020, branches paralelas) e rateio em cascata (ratear o
  resultado de outro rateio) — tudo do gate, com extensão do módulo
  se a regra real exigir.
- Pesos fracionários ou percentuais: quem chama escala para inteiros
  (ex.: basis points) antes; o módulo não aceita float.
- Qualquer alíquota, base, ente, tributo ou critério oficial real.

## Gate de verificação — V-01..V-07 (pendente, bloqueia uso real)
Antes de qualquer chamador passar parâmetros reais, fixar um rateio
ou exibir valores ao usuário, verificar em fonte oficial e registrar
fonte, vigência, perfil do contribuinte, versão dos pesos e data de
revisão, com revisão de contador:
- V-01: fundamento do rateio pretendido (qual norma manda repartir,
  entre quem, sobre qual total e com qual periodicidade) — sem
  presumir que o critério de um tributo/ente vale para outro.
- V-02: método de repartição exigido/permitido pela fonte (maior
  resto é mesmo o método? ou arredondamento independente por
  parcela, truncamento, ajuste residual numa parcela?) e unidade de
  arredondamento (centavo, real, milhar).
- V-03: pesos aplicáveis — definição, fonte dos dados, período de
  apuração, escala/precisão e tratamento de peso zero ou ausente —
  é o que preenche `weights`.
- V-04: desempate oficial em restos iguais (ordem de entrada é só
  uma possibilidade mecânica; a fonte pode mandar outro critério,
  ex.: maior peso, ordem alfabética/código do ente) — é o que
  preenche `tieBreak`; critério diferente dos dois modos exige
  estender o módulo antes do uso.
- V-05: pisos, tetos, parcelas mínimas/máximas, valores negativos e
  rateio em cascata, se a regra real os tiver — a mecânica atual não
  os modela.
- V-06: interação com fluxos existentes (parcelamento spec 018,
  compensação 019, imputação 020 — branches paralelas) sem duplicar
  repartição nem divergir de valor já gravado/exibido.
- V-07: revisão e sign-off de contador sobre V-01..V-06 antes de
  produção.

## Verification
Golden sintéticos G1–G15 em
`tests/largestRemainderApportionment.test.ts` (divisão exata, maior
resto com restos distintos, empate nos dois modos de desempate sem
sobrepor resto maior, peso zero nunca recebendo extra, total zero,
total menor que o nº de parcelas, BigInt além da precisão de
`Number` inclusive 2^53+1 e 10^30+1, total/pesos/entrada/`tieBreak`
malformados ou negativos sem conversão implícita, tetos de parcelas
e de bits nas fronteiras, breakdown auditável campo a campo sem
mutar a entrada, parcela única, invariância por escala dos pesos e
invariantes em varredura total 0–50 × conjuntos de pesos ×
desempates). Totais e pesos dos testes são inventados e não
representam valores nem critérios legais. Rodar `npm run check` e
`npm test` (AGENTS.md); dados sempre sintéticos, sem alegação de
validação legal.
