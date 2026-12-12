# Spec Kit — Calma Fiscal

## Objetivo
**Calma. Seus impostos em dia, sem susto.** Plataforma fiscal brasileira
para empresas, com foco inicial em MEI e acompanhamento de receitas,
pagamentos e obrigações. Nome comercial: Calma (nome completo em contexto
contábil/fiscal: Calma Fiscal). Domínio pretendido `calmafiscal.com.br`:
**a registrar** (nada comprado). Marca INPI: **a registrar**, com checagem
pePI ao vivo pendente — não afirmar registro inexistente. Nome interno do
repositório/pacote (`tax-platform-br`) mantido por compatibilidade.

## Estado atual (2026-12-12)
- Cadastro e gestão de empresas, autenticação, perfil e atividade
- Dashboard fiscal por empresa, analytics por período, exportação CSV
- Motor de regras tributárias versionado (`tax_rules` + migrations),
  com fonte oficial e vigência por regra — ver
  `specs/VALIDACAO-FONTE-OFICIAL.md`
- MEI 2026, Simples Nacional Anexos I–V 2026/2027, Fator R, opções
  IBS/CBS 2027, calendário de obrigações (DAS dia 20 ajustado)
- Specs 016–149 com módulos exatos e golden tests; suíte completa
  local 2026-12-11: 1.374 testes; sem banco, 1.355 pass, 0 fail,
  19 skip; contra Postgres real descartável
  (`TAX_TEST_DATABASE_URL=<descartável> npm run test:integration`),
  1.374 pass, 0 fail, 0 skip; `tsc --noEmit` (strict) OK
- Interface nova (PRs #58–#59): painel funcional, páginas públicas
  distintas, calculadoras, alertas de obrigações e exportação para o
  contador na tela
- **Produção desligada**: Render suspenso por decisão do dono; sem
  deploy de produção validado. Teste é local: `npm run dev` na porta
  3100 (roteiro completo no README; `JWT_SECRET` com 32+ caracteres)
- Gate V-01..V-06: sign-off de contador pendente para uso por terceiros
- Nome Calma Fiscal aplicado na interface (title, header, footer, login/
  painel) e nos docs em 2026-12-12; domínio e marca a registrar
- DAS-MEI 2027: parcelas fixas com fonte (Res. CGSN 190/2026: CBS
  R$ 0,994 + IBS R$ 0,006 = R$ 1,00/mês; ICMS R$ 1,00; ISS R$ 5,00),
  mas DAS total sem valor oficial — regra MEI 2027 segue inativa,
  aguardando decreto do salário mínimo de 2027 e aviso Receita/PGMEI
  (detalhe em `specs/VALIDACAO-FONTE-OFICIAL.md`)
- Pendências: registrar domínio/marca (após pePI); contador para
  terceiros; validação visual de uso real da interface

## Critérios de qualidade
- Isolamento por usuário e empresa
- Validação de CNPJ, UF e valores monetários
- Separação entre dados declarados e cálculos
- Histórico auditável de lançamentos e da versão da regra usada
- Regra tributária só com fonte oficial citada; sem fonte, pendente —
  nunca inventar alíquota, prazo ou valor
- Nenhuma recomendação fiscal apresentada como garantia legal
- Interface profissional, simples, bonita e funcional

## Próximas evoluções
1. DAS-MEI 2027 quando houver decreto do salário mínimo de 2027 e aviso oficial da Receita/PGMEI (parcelas CBS/IBS já documentadas; não ativar antes)
2. Fonte persistida/layout de exportação aceito pelo contador (CSV puro: 134; endpoint: 138; UI: 140)
3. Envio de alertas de obrigações (puros: 135–136, mensagem: 141; outbox: 142; retentativa: 143; seleção de vencidos: 144; claim/lease: 145; renovação/liberação: 146; conclusão anti-zumbi: 147; varredura de claims: 148; saúde da outbox: 149; endpoint: 137; UI de leitura: 139)
4. Sign-off de contador (gate V-01..V-06) para uso por terceiros
