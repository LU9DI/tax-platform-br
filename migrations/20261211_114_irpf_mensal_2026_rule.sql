-- Versioned IRPF monthly rule 2026: progressive table + Lei 15.270/2025 reduction.
-- Keep legal amounts in tax_rules parameters; calculation code must not embed them.
-- Sources: Receita Federal — tabela progressiva mensal 2026 (Lei 15.191/2025):
-- isento ate 2428.80; 7,5% ded. 182,16; 15% ded. 394,16; 22,5% ded. 675,49;
-- 27,5% ded. 908,73; dependente 189,59; desconto simplificado mensal 607,20.
-- Reducao Lei 15.270/2025: rendimentos ate 5000,00 imposto zero (reducao ate
-- 312,89); de 5000,01 a 7350,00 reducao = 978,62 - 0,133145 x rendimentos;
-- acima de 7350,00 sem reducao.
-- Golden vector: 6000,00 com desconto simplificado -> base 5392,80,
-- imposto da tabela 574,29, reducao 179,75, imposto final 394,54.

UPDATE tax_rules
SET active = false
WHERE code = 'IRPF_MENSAL_2026'
  AND tax_year = 2026
  AND active = true;

INSERT INTO tax_rules
(id,tax_year,code,name,version,source_url,source_reference,parameters,effective_from,effective_to,active)
VALUES
(
  '00000000-0000-0000-0000-000000000278',
  2026,
  'IRPF_MENSAL_2026',
  'IRPF mensal 2026 - tabela progressiva e reducao',
  '2026.1',
  'https://www.gov.br/receitafederal/pt-br/assuntos/orientacao-tributaria/tributos/irpf',
  'Lei 15.191/2025 (tabela progressiva mensal 2026) e Lei 15.270/2025 (reducao do imposto)',
  '{"brackets":[{"max_base":2428.80,"rate":0,"deduction":0},{"max_base":2826.65,"rate":0.075,"deduction":182.16},{"max_base":3751.05,"rate":0.15,"deduction":394.16},{"max_base":4664.68,"rate":0.225,"deduction":675.49},{"max_base":null,"rate":0.275,"deduction":908.73}],"dependent_deduction":189.59,"simplified_discount":607.20,"reduction":{"zero_tax_up_to_income":5000.00,"max_reduction":312.89,"formula_intercept":978.62,"formula_coefficient":0.133145,"formula_up_to_income":7350.00}}',
  '2026-01-01','2026-12-31',true
)
ON CONFLICT (tax_year, code, version) DO UPDATE SET name = EXCLUDED.name, source_url = EXCLUDED.source_url, source_reference = EXCLUDED.source_reference, parameters = EXCLUDED.parameters, effective_from = EXCLUDED.effective_from, effective_to = EXCLUDED.effective_to, active = EXCLUDED.active;
