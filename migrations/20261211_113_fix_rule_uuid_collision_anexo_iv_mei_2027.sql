-- Correção da colisão de UUID das migrations ...274/275/276 (revisão 2026-12-11).
-- IDs antigos foram reutilizados por regras diferentes: Anexo I/II 2027 foram
-- sobrescritos e Fator R 2026.2/2027.2 nunca entraram (ON CONFLICT DO NOTHING).
-- Esta migration reinstala as regras perdidas com IDs novos, sem editar as antigas.
-- Fontes: ver source_url/source_reference de cada regra (Res. CGSN 190/2026;
-- LC 123/2006 art. 18 §§5º-J a 5º-M; Res. CGSN 140/2018 art. 26).

INSERT INTO tax_rules
(id,tax_year,code,name,version,source_url,source_reference,parameters,effective_from,effective_to,active)
VALUES
('00000000-0000-4000-8000-000000000278',2027,'SIMPLES_NACIONAL_ANEXO_I_2027','Simples Nacional 2027 - Anexo I Comércio','2027.1',
'https://normas.receita.fazenda.gov.br/sijut2consulta/consulta.action?orgaosSelecionados=CGSN&tipoData=2',
'Resolução CGSN nº 190, de 04/08/2026, Anexo I; vigência 01/01/2027 a 31/12/2028.',
'{"annex": "I", "activity": "commerce", "brackets": [{"max_revenue_12m": 180000, "nominal_rate": 0.04, "deduction": 0}, {"max_revenue_12m": 360000, "nominal_rate": 0.073, "deduction": 5940}, {"max_revenue_12m": 720000, "nominal_rate": 0.095, "deduction": 13860}, {"max_revenue_12m": 1800000, "nominal_rate": 0.107, "deduction": 22500}, {"max_revenue_12m": 3600000, "nominal_rate": 0.143, "deduction": 87300}, {"max_revenue_12m": 4800000, "nominal_rate": 0.189, "deduction": 378000}], "rbt12_start_of_activity": {"applicable_first_months": 12, "first_month_multiplier": 12, "subsequent_months_average_multiplier": 12}}'::jsonb,
'2027-01-01','2027-12-31',true)
ON CONFLICT (tax_year,code,version) DO UPDATE SET name=EXCLUDED.name,source_url=EXCLUDED.source_url,source_reference=EXCLUDED.source_reference,parameters=EXCLUDED.parameters,effective_from=EXCLUDED.effective_from,effective_to=EXCLUDED.effective_to,active=true;

INSERT INTO tax_rules
(id,tax_year,code,name,version,source_url,source_reference,parameters,effective_from,effective_to,active)
VALUES
('00000000-0000-4000-8000-000000000279',2027,'SIMPLES_NACIONAL_ANEXO_II_2027','Simples Nacional 2027 - Anexo II Indústria','2027.1',
'https://normas.receita.fazenda.gov.br/sijut2consulta/consulta.action?orgaosSelecionados=CGSN&tipoData=2',
'Resolução CGSN nº 190, de 04/08/2026, Anexo II; vigência 01/01/2027 a 31/12/2028.',
'{"annex": "II", "activity": "industry", "brackets": [{"max_revenue_12m": 180000, "nominal_rate": 0.045, "deduction": 0}, {"max_revenue_12m": 360000, "nominal_rate": 0.078, "deduction": 5940}, {"max_revenue_12m": 720000, "nominal_rate": 0.1, "deduction": 13860}, {"max_revenue_12m": 1800000, "nominal_rate": 0.112, "deduction": 22500}, {"max_revenue_12m": 3600000, "nominal_rate": 0.147, "deduction": 85500}, {"max_revenue_12m": 4800000, "nominal_rate": 0.299, "deduction": 720000}], "rbt12_start_of_activity": {"applicable_first_months": 12, "first_month_multiplier": 12, "subsequent_months_average_multiplier": 12}}'::jsonb,
'2027-01-01','2027-12-31',true)
ON CONFLICT (tax_year,code,version) DO UPDATE SET name=EXCLUDED.name,source_url=EXCLUDED.source_url,source_reference=EXCLUDED.source_reference,parameters=EXCLUDED.parameters,effective_from=EXCLUDED.effective_from,effective_to=EXCLUDED.effective_to,active=true;

INSERT INTO tax_rules
(id,tax_year,code,name,version,source_url,source_reference,parameters,effective_from,effective_to,active)
VALUES
('00000000-0000-4000-8000-000000000280',2026,'SIMPLES_NACIONAL_FATOR_R_2026','Simples Nacional 2026 - Fator R','2026.2',
'https://www8.receita.fazenda.gov.br/SimplesNacional/Arquivos/manual/PerguntaoSN.pdf',
'Lei Complementar 123/2006, art. 18, §§ 5º-J a 5º-M; Resolução CGSN 140/2018, art. 26; Perguntas e Respostas do Simples Nacional',
'{"threshold":0.28,"period_months":12,"ratio":"FS12/RBT12","zero_both_factor":0.01,"zero_revenue_factor":0.28,"zero_fs_factor":0.01,"fs12":{"includes":["employee_and_avulso_remuneration","individual_contributor_remuneration","13th_salary","employer_social_security_contribution","FGTS"],"excludes_examples":["rent","profit_distribution","intern_payments","MEI_payments"]},"rbt12":{"basis":"revenue_accrued_in_the_12_months_before_calculation_period"},"selection":{"greater_or_equal_threshold":"III","below_threshold":"V"}}',
'2026-01-01','2026-12-31',true)
ON CONFLICT (tax_year,code,version) DO UPDATE SET name=EXCLUDED.name,source_url=EXCLUDED.source_url,source_reference=EXCLUDED.source_reference,parameters=EXCLUDED.parameters,effective_from=EXCLUDED.effective_from,effective_to=EXCLUDED.effective_to,active=true;

INSERT INTO tax_rules
(id,tax_year,code,name,version,source_url,source_reference,parameters,effective_from,effective_to,active)
VALUES
('00000000-0000-4000-8000-000000000281',2027,'SIMPLES_NACIONAL_FATOR_R_2027','Simples Nacional 2027 - Fator R','2027.2',
'https://normas.receita.fazenda.gov.br/sijut2consulta/consulta.action?orgaosSelecionados=CGSN&tipoData=2',
'Resolução CGSN nº 190, de 04/08/2026, art. 1º e alterações do art. 26 da Resolução CGSN nº 140/2018; efeitos a partir de 01/01/2027.',
'{"threshold":0.28,"period_months":12,"ratio":"FS12/RBT12","window_basis":"12_months_antecedent_to_month_before_PA","startup_fixed_months":2,"startup_fixed_factor":0.28,"zero_both_factor":0.01,"zero_revenue_factor":0.28,"zero_fs_factor":0.01,"startup_after_second_month_basis":"FS12/RBT12","fs12":{"includes":["employee_and_avulso_remuneration","individual_contributor_remuneration","13th_salary","employer_social_security_contribution","FGTS"]},"selection":{"greater_or_equal_threshold":"III","below_threshold":"V"}}',
'2027-01-01','2027-12-31',true)
ON CONFLICT (tax_year,code,version) DO UPDATE SET name=EXCLUDED.name,source_url=EXCLUDED.source_url,source_reference=EXCLUDED.source_reference,parameters=EXCLUDED.parameters,effective_from=EXCLUDED.effective_from,effective_to=EXCLUDED.effective_to,active=true;

-- Anexo IV 2026 (faltava no repo). Fonte oficial: LC 123/2006, Anexo IV, redação da LC 155/2016 (vigência desde 01/01/2018).
INSERT INTO tax_rules
(id,tax_year,code,name,version,source_url,source_reference,parameters,effective_from,effective_to,active)
VALUES
('00000000-0000-4000-8000-000000000282',2026,'SIMPLES_NACIONAL_ANEXO_IV_2026','Simples Nacional 2026 - Anexo IV Serviços','2026.1',
'https://portaldalegislacao.presidencia.gov.br/ccivil_03/leis/lcp/lcp123.htm',
'LC 123/2006, Anexo IV, redação da LC 155/2016 (vigência desde 01/01/2018).',
'{"annex": "IV", "activity": "services", "brackets": [{"max_revenue_12m": 180000, "nominal_rate": 0.045, "deduction": 0}, {"max_revenue_12m": 360000, "nominal_rate": 0.09, "deduction": 8100}, {"max_revenue_12m": 720000, "nominal_rate": 0.102, "deduction": 12420}, {"max_revenue_12m": 1800000, "nominal_rate": 0.14, "deduction": 39780}, {"max_revenue_12m": 3600000, "nominal_rate": 0.22, "deduction": 183780}, {"max_revenue_12m": 4800000, "nominal_rate": 0.33, "deduction": 828000}]}'::jsonb,
'2026-01-01','2026-12-31',true)
ON CONFLICT (tax_year,code,version) DO UPDATE SET name=EXCLUDED.name,source_url=EXCLUDED.source_url,source_reference=EXCLUDED.source_reference,parameters=EXCLUDED.parameters,effective_from=EXCLUDED.effective_from,effective_to=EXCLUDED.effective_to,active=true;

-- Anexo IV 2027 (faltava no repo). Fonte oficial: LC 214/2025, art. 519 e Anexo XXI (Anexo IV da LC 123/2006, vigência 01/01/2027 a 31/12/2028; 6ª faixa 32,9%).
INSERT INTO tax_rules
(id,tax_year,code,name,version,source_url,source_reference,parameters,effective_from,effective_to,active)
VALUES
('00000000-0000-4000-8000-000000000283',2027,'SIMPLES_NACIONAL_ANEXO_IV_2027','Simples Nacional 2027 - Anexo IV Serviços','2027.1',
'https://portaldalegislacao.presidencia.gov.br/ccivil_03/leis/lcp/lcp214.htm#art519',
'LC 214/2025, art. 519 e Anexo XXI (Anexo IV da LC 123/2006, vigência 01/01/2027 a 31/12/2028; 6ª faixa 32,9%).',
'{"annex": "IV", "activity": "services", "brackets": [{"max_revenue_12m": 180000, "nominal_rate": 0.045, "deduction": 0}, {"max_revenue_12m": 360000, "nominal_rate": 0.09, "deduction": 8100}, {"max_revenue_12m": 720000, "nominal_rate": 0.102, "deduction": 12420}, {"max_revenue_12m": 1800000, "nominal_rate": 0.14, "deduction": 39780}, {"max_revenue_12m": 3600000, "nominal_rate": 0.22, "deduction": 183780}, {"max_revenue_12m": 4800000, "nominal_rate": 0.329, "deduction": 828000}], "rbt12_start_of_activity": {"applicable_first_months": 12, "first_month_multiplier": 12, "subsequent_months_average_multiplier": 12}}'::jsonb,
'2027-01-01','2027-12-31',true)
ON CONFLICT (tax_year,code,version) DO UPDATE SET name=EXCLUDED.name,source_url=EXCLUDED.source_url,source_reference=EXCLUDED.source_reference,parameters=EXCLUDED.parameters,effective_from=EXCLUDED.effective_from,effective_to=EXCLUDED.effective_to,active=true;

-- MEI 2027: teto R$ 110 mil (LC 238/2026 art. 2º, efeitos 01/01/2027; R$ 140 mil a partir de 2028).
-- DAS 2027 sem valor oficial publicado até 11/12/2026: regra INATIVA, sem inventar valor.
INSERT INTO tax_rules
(id,tax_year,code,name,version,source_url,source_reference,parameters,effective_from,effective_to,active)
VALUES
('00000000-0000-4000-8000-000000000284',2027,'MEI_2027','MEI 2027 - teto (DAS pendente de fonte oficial)','2027.0-pending',
'https://portaldalegislacao.presidencia.gov.br/ccivil_03/leis/lcp/lcp238.htm',
'LC 238/2026, arts. 2º, 3º e 10: teto de R$ 110.000,00 em 2027 (R$ 9.166,67/mês no início de atividade), condicionado à renúncia na LOA 2027-2029; DAS 2027 sem fonte oficial publicada.',
'{"annual_limit": 110000, "monthly_limit_start_of_activity": 9166.67, "monthly_das": null, "das_status": "pending_official_source", "fixed_parcels_2027_2028": {"icms": 1, "iss": 5, "cbs": 0.994, "ibs": 0.006, "total": 7}, "budget_condition": "LC 238/2026 art. 3º: ampliação condicionada à renúncia na LOA 2027-2029", "note": "DAS-MEI 2027 total ainda sem fonte oficial publicada (depende do salário mínimo de 2027); não usar para cálculo até publicação oficial. Regra inativa de propósito."}'::jsonb,
'2027-01-01','2027-12-31',false)
ON CONFLICT (tax_year,code,version) DO UPDATE SET parameters=EXCLUDED.parameters,source_url=EXCLUDED.source_url,source_reference=EXCLUDED.source_reference,active=false;
