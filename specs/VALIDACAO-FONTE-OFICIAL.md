# Tax — revisão completa + validação com fonte oficial (2026-12-11)

Estado conferido: main pós-PR #54 (34a81ce, specs 016–120), PRs abertos
#14–#52. Execução autorizada pelo usuário em 2026-12-11 21:09 BRT;
correções aplicadas na branch de revisão (migration 113: colisão de UUID,
Anexo IV 2026/2027, teto MEI 2027 com DAS pendente de fonte oficial).

## Validação com fonte oficial

Confirmadas (valor no repo = fonte):
- MEI 2026: limite R$ 81.000; DAS R$ 82,05/86,05/87,05 (INSS 5% do salário
  mínimo de R$ 1.621 = R$ 81,05 + ICMS R$ 1 / ISS R$ 5). Fonte: gov.br/
  Receita Federal, valores DAS-MEI 2026 (02/01/2026); Decreto 12.797/2025.
- RTC 2026: CBS 0,9% e IBS 0,1% em fase de teste (EC 132/2023, ADCT
  art. 125; LC 214/2025). Ressalva: é destaque/teste, sem recolhimento
  efetivo para quem cumpre obrigações acessórias — a UI/docs não podem
  apresentar como imposto devido.
- Simples Nacional Anexos I, II, III e V 2026: faixas, alíquotas nominais
  e parcelas a deduzir conferem com LC 123/2006 (redação LC 155/2016).
- Simples 2027: só a 6ª faixa cai 0,1 p.p. (I 18,9%, II 29,9%, III 32,9%,
  V 30,4%) — LC 214/2025 art. 519, Anexos XVIII–XXII, vigência 2027–2028.
  Valores no repo conferem.
- Fator R: limiar 28%, FS12/RBT12, >=28% Anexo III, <28% Anexo V
  (LC 123 art. 18 §§5º-J a 5º-M; Res. CGSN 140/2018 art. 26).
- Opção IBS/CBS híbrido 2027: janela 01/09–30/10/2026 e cancelamento
  03/11–20/12/2026 (Res. CGSN 194/2026) — migration 2027.2 já corrigiu.
- DAS dia 20 do mês seguinte, sem expediente bancário prorroga para o
  dia útil seguinte (Res. CGSN 140/2018 art. 40; LC 123 art. 21 III).
  Spec 016 correta, incl. 20/11 feriado desde Lei 14.759/2023.
- DASN-SIMEI até 31/05 (gov.br/SECOM, maio/2026: prazo encerra 31/05
  mesmo caindo em domingo em 2026) — código manter 31/05 está certo.
- PR #51 IRPF mensal 2026: tabela Lei 15.191/2025 (isento até
  R$ 2.428,80; 7,5/15/22,5/27,5%; deduções 182,16/394,16/675,49/908,73;
  dependente R$ 189,59; simplificado R$ 607,20) e redução Lei 15.270/2025
  (zero até R$ 5.000, máx. R$ 312,89; 978,62 − 0,133145×rendimentos até
  R$ 7.350). Fonte: Receita Federal "Tributação de 2026" (atualizada
  27/04/2026). Golden R$ 6.000 → R$ 394,54 bate com exemplo oficial.
- PR #52 carnê-leão: DARF 0190, último dia útil do mês subsequente,
  período de apuração = último dia do mês do recebimento, DARF < R$ 10
  acumula (Receita Federal "Como pagar" carnê-leão). Multa 0,33%/dia até
  20% + Selic citada só como fora de escopo — correto não implementar
  sem gate.

Erradas / faltando / desatualizadas:
1. CRÍTICO — colisão de UUID nas migrations de regras: id ...274 é
   Anexo I 2027 e depois Opções IBS/CBS 2027.2 (ON CONFLICT DO UPDATE
   sobrescreve o Anexo I); id ...275 é Anexo II 2027, depois Fator R
   2026.2 (DO NOTHING, não entra) e Composição de Receita 2027
   (DO UPDATE sobrescreve o Anexo II); id ...276 é Classificação
   Fator R 2027 e Fator R 2027.2 (DO NOTHING; como a 2027.1 é desativada,
   fica sem regra Fator R 2027 ativa). Resultado num banco migrado do
   zero: Anexo I/II 2027 somem, Fator R 2026.2/2027.2 não entram.
   Correção: migration nova com IDs novos reinstalando as regras
   perdidas (nunca editar migration antiga), + teste de integração que
   conte regras ativas por código/ano.
2. Anexo IV não existe no repo (nem 2026 nem 2027). Tabela oficial:
   4,5/9/10,2/14/22/33% (32,9% em 2027–28), deduções
   0/8.100/12.420/39.780/183.780/828.000 (LC 123 Anexo IV; LC 214/2025
   para 2027). Sem ele, serviço do §5º-C não calcula.
3. MEI 2027 não existe: LC 238/2026 (21/10/2026) fixa teto R$ 110 mil
   em 2027 e R$ 140 mil em 2028 (condicionado à renúncia na LOA
   2027–2029). DAS 2027 depende do salário mínimo de 2027 e das
   parcelas IBS/CBS — não inventar; regra 2027 só com fonte publicada.
4. PR #52 carnê-leão: vencimento só pula fim de semana; main já tem
   businessCalendar.lastBusinessDayOfMonth (feriados). Corrigir antes
   do merge para não nascer vencimento errado em feriado.
5. README/docs desatualizados: README não cita MEI/Simples/IRPF, specs,
   gate, como rodar/testar; docs/SPEC_KIT.md diz "Deploy de produção
   validado" e lista como futuras coisas já feitas (motor de regras,
   testes). Render está desligado por decisão do usuário.

Módulos estatísticos (specs 023–120): nenhum afirma regra/alíquota
oficial (só businessCalendar cita lei). Gate V-01..V-06/V-07 por spec
segue válido para valores reais; validação por fonte não substitui
contador (sign-off é o último item de cada gate).

## Revisão de código/testes/PRs

- 107 módulos de domínio, 132 arquivos de teste, 108 specs. 105 testes
  são golden G1–G9 repetidos (mecânica exata, cobertura real do módulo,
  mas não do produto). 16 testes de integração pulam sem banco — foi
  assim que a colisão de UUID passou. PR #50 resolve isso (CI com
  Postgres, zero skip silencioso): mergear cedo.
- Duplicidades restantes conhecidas e documentadas (Kakwani 069/081,
  desvio médio 044/064, 078/078b). 74 `as any` nas rotas (validação de
  fronteira fraca; PRs #23/#25 tratam parte no MEI).
- PRs abertos: #14, #20–#26 com verify vermelho (base antiga);
  #34, #36 (deps), #38–#48 (segurança T009), #49 (automação), #50
  (integração), #51 (IRPF), #52 (carnê-leão, empilhado no #51) com
  checks verdes no head, mas base anterior à integração das specs —
  merge exige rebase/conflito em taxService/taxRoutes/obligationRoutes
  e reteste. Ordem sugerida: #50 → #38–#48 → #51 → #52 (com feriados)
  → #49 → #34/#36; #14/#20/#23/#25 revisar se ainda fazem sentido após
  os merges (provável fechar redundante), #21/#22 idem, #24/#26
  pequenos, conferir se já não entraram na main.
- Interface: existe UI embutida em server.ts (landing + painel em
  template strings, ~191 linhas gigantes), com gradientes e visual
  genérico — exatamente a "cara de vibecode" que o usuário rejeitou.
  Precisa redesenho sóbrio: paleta neutra sem gradiente, tipografia/
  espaçamento consistentes, estados vazio/erro/carregando, validação
  com mensagens claras, responsivo, foco/contraste/labels, ligada aos
  cálculos reais (MEI, Simples, IRPF/carnê-leão quando mergeados).

## Teste nosso (local, sem Render) — roteiro quando liberado

1. Subir Postgres local (docker-compose.yml do repo) e aplicar
   migrations; conferir regras ativas por código (pega a colisão).
2. `npm ci && npm run check && npm test` + testes de integração (PR #50).
3. Subir servidor local, criar conta/empresa MEI de exemplo, gerar
   obrigações (DAS dia 20 ajustado + DASN 31/05), calcular MEI/Simples
   com os golden vectors deste relatório e conferir na tela.
Gate de contador bloqueia uso por terceiros, não nosso teste interno.

## Nota

Tax: 3,5/5 nesta revisão (a integração subiu, mas a colisão de UUID
derruba regra 2027 em banco real e Anexo IV/MEI 2027 faltam).
Para 4,5: corrigir colisão + Anexo IV + MEI 2027 com fonte, mergear
#50/#51/#52 e segurança, UI profissional, README real, e sign-off de
contador para uso por terceiros.

## Atualização 2026-12-12 — nome Calma Fiscal e DAS-MEI 2027 (sem ativar valor)

Nome comercial aplicado: **Calma** (nome completo em contexto
contábil/fiscal: **Calma Fiscal**), tagline "Calma. Seus impostos em dia,
sem susto." Domínio pretendido `calmafiscal.com.br` e marca no INPI:
**a registrar** (checagem pePI ao vivo pendente; nada comprado/registrado).
Risco conhecido: proximidade com Calima (ERP contábil da Projetus) —
mitigação é usar "Calma Fiscal" por extenso nesse contexto.

### DAS-MEI 2027: o que já tem fonte e o que falta

- **Parcelas fixas 2027–2028 (com fonte, já registradas na regra inativa):**
  a partir de 01/01/2027 o DAS-MEI ganha CBS de R$ 0,994 e IBS de
  R$ 0,006, somando **R$ 1,00/mês**. Tabela completa das parcelas fixas
  2027–2028: ICMS R$ 1,00, ISS R$ 5,00, CBS R$ 0,994, IBS R$ 0,006 —
  total das parcelas fixas **R$ 7,00**. Fonte: Resolução CGSN nº 190/2026
  (DOU, edição extra 149-A de 10/08/2026), que incluiu o Anexo XIII na
  Resolução CGSN nº 140/2018; os mesmos valores estão no Anexo VII da
  LC 123/2006, incluído pela LC 214/2025.
- **Ambiguidade em aberto:** o "total R$ 7,00" é a soma das colunas do
  anexo. A leitura atual (a mesma de 2026) é ICMS/ISS só para quem é
  contribuinte de cada imposto conforme a atividade, e CBS+IBS
  (R$ 1,00) para todo MEI. A leitura alternativa — R$ 7,00 para todos —
  só é resolvida pelo aviso oficial da Receita/PGMEI de 2027. Até lá,
  nenhuma das duas vira cobrança no sistema.
- **Salário mínimo de 2027 (conta fechada, valor ainda não oficial):**
  o INPC de novembro/2026 (IBGE, divulgado em 11/12/2026) fechou em
  4,89% em 12 meses; aplicada a regra da Lei 14.663/2023, a conta fecha
  em **R$ 1.743** e a imprensa atribui a confirmação ao Ministério do
  Planejamento e Orçamento. Mas o art. 4º da Lei 14.663/2023 exige
  **decreto presidencial**, ainda não publicado em 12/12/2026. Sem
  decreto, R$ 1.743 é estimativa, não valor oficial.
- **Receita:** até 12/12/2026 não foi publicado o aviso "MEI –
  atualização de valores devidos em 2027" (o último é o de 2026, de
  02/01/2026, com INSS de R$ 81,05 = 5% de R$ 1.621, Decreto
  12.797/2025). O teto de 2027 (R$ 110 mil, LC 238/2026) já estava
  registrado na regra inativa.
- **Conta condicional (NÃO oficial, só para conferência futura):** se o
  decreto confirmar R$ 1.743, o INSS (5%) será R$ 87,15 e, na leitura
  atual (ICMS/ISS só para contribuinte, CBS+IBS para todos), o DAS
  ficaria em R$ 89,15 (comércio/indústria), R$ 93,15 (serviços) e
  R$ 94,15 (comércio e serviços). Esses números são condicionais e
  pendentes — nunca apresentar como oficiais nem usar para cálculo.
- **Estado no sistema:** regra `MEI_2027` (versão `2027.0-pending`)
  segue **inativa**, com `monthly_das: null`, parcelas fixas registradas
  como pendentes com fonte e nota explicando a ambiguidade (migration
  116). Nenhum valor inventado, nenhuma cobrança ativada.
- **Evento que destrava:** publicação do decreto do salário mínimo de
  2027 **e** do aviso da Receita/PGMEI com os valores de 2027. Só então
  criar a regra ativa com os valores oficiais e golden tests.

### Fontes oficiais desta atualização

- Teto MEI (LC 238/2026): https://www.gov.br/receitafederal/pt-br/assuntos/noticias/2026/novembro/perdao-das-dividas-do-mei-sera-automatico-nao-e-preciso-fazer-pedido
  e texto da lei já citado na regra: https://portaldalegislacao.presidencia.gov.br/ccivil_03/leis/lcp/lcp238.htm
- Receita, DAS 2026 ("MEI – atualização de valores devidos em 2026",
  02/01/2026): https://www8.receita.fazenda.gov.br/simplesnacional/Noticias/NoticiaCompleta.aspx?id=c3b2044c-ff97-432a-b33c-ecf2a3df6dc3
- Planalto, Decreto 12.797/2025 (salário mínimo de 2026, R$ 1.621):
  https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/decreto/d12797.htm
- Planalto, Lei 14.663/2023 (regra do salário mínimo; art. 4º exige
  decreto): https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2023/lei/l14663.htm
- IBGE, INPC de novembro/2026 (0,41% no mês; 4,89% em 12 meses):
  https://agenciadenoticias.ibge.gov.br/agencia-sala-de-imprensa/2013-agencia-de-noticias/releases/49019-ipca-fica-em-0-36-em-novembro
- DOU, Resolução CGSN nº 190/2026 (edição extra 149-A, 10/08/2026;
  Anexo XIII da Res. CGSN 140/2018) — texto via normas da Receita:
  https://normas.receita.fazenda.gov.br/sijut2consulta/consulta.action?orgaosSelecionados=CGSN&tipoData=2
- Receita sobre a Res. CGSN 190/2026 (efeitos a partir de 01/01/2027):
  https://www.gov.br/receitafederal/pt-br/assuntos/noticias/2026/agosto/cgsn-atualiza-regras-do-simples-nacional-para-adequacao-a-reforma-tributaria-do-consumo
- LC 214/2025 (incluiu o Anexo VII na LC 123/2006 com os valores fixos
  do MEI) — texto compilado no Planalto, lei complementar nº 214, de
  16/01/2025; conferência dos valores pelo Anexo XIII acima.
