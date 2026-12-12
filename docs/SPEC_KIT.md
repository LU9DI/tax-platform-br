# Spec Kit — Tax Platform BR

## Objetivo
Plataforma fiscal brasileira para empresas, com foco inicial em MEI e
acompanhamento de receitas, pagamentos e obrigações.

## Estado atual (2026-12-11)
- Cadastro e gestão de empresas, autenticação, perfil e atividade
- Dashboard fiscal por empresa, analytics por período, exportação CSV
- Motor de regras tributárias versionado (`tax_rules` + migrations),
  com fonte oficial e vigência por regra — ver
  `specs/VALIDACAO-FONTE-OFICIAL.md`
- MEI 2026, Simples Nacional Anexos I–V 2026/2027, Fator R, opções
  IBS/CBS 2027, calendário de obrigações (DAS dia 20 ajustado)
- Specs 016–148 com módulos exatos e golden tests; suíte completa
  local 2026-12-11: 1.364 testes, 1.345 pass, 0 fail, 19 skip
- **Produção desligada**: Render suspenso por decisão do dono; sem
  deploy de produção validado. Teste é local (ver README).
- Gate V-01..V-06: sign-off de contador pendente para uso por terceiros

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
1. DAS-MEI 2027 quando houver fonte oficial publicada
2. Exportação para contador
3. Alertas de obrigações
4. Sign-off de contador (gate V-01..V-06) para uso por terceiros
