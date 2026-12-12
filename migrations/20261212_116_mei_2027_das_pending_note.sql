-- DAS-MEI 2027: documenta as parcelas fixas com fonte SEM ativar valor.
-- A regra MEI_2027 (2027.0-pending) continua INATIVA e com monthly_das null:
-- falta o decreto do salário mínimo de 2027 (Lei 14.663/2023, art. 4º) e o
-- aviso oficial da Receita/PGMEI de 2027. A conta com o INPC de nov/2026
-- (IBGE, 4,89% em 12 meses) fecha em R$ 1.743, mas isso ainda não é oficial.
-- Parcelas fixas 2027-2028 (Resolução CGSN nº 190/2026, Anexo XIII da
-- Resolução CGSN nº 140/2018; Anexo VII da LC 123/2006 incluído pela
-- LC 214/2025): ICMS R$ 1,00, ISS R$ 5,00, CBS R$ 0,994, IBS R$ 0,006
-- (CBS+IBS = R$ 1,00/mês a partir de 01/01/2027; total das parcelas R$ 7,00).
-- Ambiguidade em aberto: ICMS/ISS só para contribuinte (leitura atual, igual
-- a 2026) vs. total de R$ 7,00 para todos; só o aviso Receita/PGMEI resolve.
-- Detalhe e URLs oficiais: specs/VALIDACAO-FONTE-OFICIAL.md (2026-12-12).

UPDATE tax_rules
SET parameters = parameters || jsonb_build_object(
      'fixed_parcels_2027_2028', jsonb_build_object(
        'icms', 1, 'iss', 5, 'cbs', 0.994, 'ibs', 0.006, 'total', 7,
        'cbs_ibs_total', 1,
        'source', 'Resolução CGSN nº 190/2026, Anexo XIII da Resolução CGSN nº 140/2018 (DOU edição extra 149-A, 10/08/2026); Anexo VII da LC 123/2006 incluído pela LC 214/2025',
        'status', 'pending_official_source'
      ),
      'das_status', 'pending_official_source',
      'monthly_das', NULL,
      'minimum_wage_2027', jsonb_build_object(
        'estimated_value', 1743,
        'status', 'pending_presidential_decree',
        'note', 'Conta fechada com INPC nov/2026 (IBGE, 4,89% em 12 meses) pela Lei 14.663/2023; decreto presidencial (art. 4º) ainda não publicado em 12/12/2026. Valor NÃO oficial.'
      ),
      'note', 'DAS-MEI 2027 total ainda sem fonte oficial publicada: faltam o decreto do salário mínimo de 2027 e o aviso da Receita/PGMEI. Parcelas fixas 2027-2028 com fonte (ICMS 1,00; ISS 5,00; CBS 0,994; IBS 0,006; total 7,00), mas ambiguidade ICMS/ISS só para contribuinte vs. total para todos só o PGMEI 2027 resolve. Não usar para cálculo até publicação oficial. Regra inativa de propósito.'
    ),
    source_reference = 'LC 238/2026, arts. 2º, 3º e 10: teto de R$ 110.000,00 em 2027, condicionado à renúncia na LOA 2027-2029. Parcelas fixas 2027-2028: Resolução CGSN nº 190/2026 (Anexo XIII da Res. CGSN 140/2018) e Anexo VII da LC 123/2006 (LC 214/2025): ICMS R$ 1,00, ISS R$ 5,00, CBS R$ 0,994, IBS R$ 0,006. DAS total 2027 sem fonte oficial (decreto do salário mínimo e aviso Receita/PGMEI pendentes).',
    active = false
WHERE tax_year = 2027 AND code = 'MEI_2027' AND version = '2027.0-pending';
