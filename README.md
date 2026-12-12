# Calma Fiscal

**Calma. Seus impostos em dia, sem susto.**

Plataforma tributária brasileira (MEI, Simples Nacional, obrigações e
cálculos auditáveis) em Node.js + TypeScript + Express + PostgreSQL.
Repositório independente do Filtra.AI (nome interno do repositório/pacote:
`tax-platform-br`, mantido por compatibilidade).

## Nome comercial (2026-12-12)

- Nome: **Calma**, nome completo em contexto contábil/fiscal: **Calma Fiscal**
  (mitigação da proximidade fonética com Calima, ERP contábil da Projetus:
  usar sempre o nome completo nesse contexto e identidade visual distante).
- Domínio pretendido: `calmafiscal.com.br` — **a registrar** (disponível na
  consulta de 12/12/2026; `calma.com.br` estava registrado/congelado).
  Nada foi comprado.
- Marca no INPI: **a registrar** — checagem ao vivo no pePI ainda pendente
  antes de qualquer registro. Não há marca registrada nem domínio registrado
  em nome do projeto neste momento.

## Estado real (2026-12-12)

- **Produção desligada por decisão do dono**: o serviço no Render está
  suspenso e não deve ser reativado sem pedido explícito. Não há deploy
  de produção validado neste momento.
- Motor de regras tributárias versionadas em `tax_rules` (migrations),
  com fonte oficial e vigência por regra. Validação regra a regra em
  [`specs/VALIDACAO-FONTE-OFICIAL.md`](specs/VALIDACAO-FONTE-OFICIAL.md).
- Regras vigentes: MEI 2026, Simples Nacional Anexos I–V 2026/2027,
  Fator R, opções IBS/CBS 2027, composição de receita 2027, DAS dia 20
  ajustado por dias úteis/feriados (spec 016).
- MEI 2027: teto de R$ 110 mil (LC 238/2026) registrado como regra
  **inativa**. Parcelas fixas 2027–2028 já têm fonte (Res. CGSN 190/2026,
  Anexo XIII da Res. CGSN 140/2018; Anexo VII da LC 123 incluído pela
  LC 214/2025): ICMS R$ 1,00, ISS R$ 5,00, CBS R$ 0,994 e IBS R$ 0,006
  (CBS+IBS = R$ 1,00/mês a partir de 01/01/2027; total das parcelas
  fixas R$ 7,00). O DAS total de 2027 segue **sem valor oficial**: falta
  o decreto do salário mínimo de 2027 (a conta com INPC de nov/2026 fecha
  em R$ 1.743, ainda não oficial) e o aviso da Receita/PGMEI. Nenhum
  valor foi inventado nem ativado — detalhe e fontes em
  [`specs/VALIDACAO-FONTE-OFICIAL.md`](specs/VALIDACAO-FONTE-OFICIAL.md).
- Specs 016–149 em `specs/` (módulos exatos puros + golden tests).
  Suíte completa local em 2026-12-11: 1.374 testes; sem banco,
  1.355 pass, 0 fail, 19 skip; contra Postgres real descartável,
  1.374 pass, 0 fail, 0 skip; `tsc --noEmit` (strict) OK.
- Interface nova (PRs #58–#59): painel funcional, páginas públicas
  distintas, calculadoras na tela, alertas de obrigações (vazio/erro) e
  exportação para o contador na tela.
- Gate V-01..V-06: uso por terceiros exige sign-off de contador; teste
  interno nosso não é bloqueado pelo gate. Nenhum cálculo é apresentado
  como garantia legal.
- Pendências: registrar domínio `calmafiscal.com.br` e marca no INPI
  (após checagem pePI ao vivo; nada comprado/registrado ainda); DAS-MEI
  2027 aguardando decreto do salário mínimo + aviso Receita/PGMEI
  (valor não inventado, regra inativa); sign-off de contador para uso
  por terceiros; validação visual de uso real da interface.

## Como testar localmente (nosso teste, sem Render)

```bash
npm ci
npm run check          # tsc --noEmit (strict)
npm test               # suíte completa (integração com banco pula sem DB)
docker compose up -d db
# integração/e2e contra Postgres descartável (falha se houver skip):
TAX_TEST_DATABASE_URL=postgres://app:app@localhost:5432/app_test npm run test:integration
DATABASE_URL=postgres://app:app@localhost:5432/app npx tsx scripts/migrate.ts
# JWT_SECRET precisa ter pelo menos 32 caracteres:
DATABASE_URL=postgres://app:app@localhost:5432/app JWT_SECRET=dev-local-secret-0123456789abcdef PORT=3100 npm run dev
```

Roteiro manual (nosso teste):

1. Abrir `http://localhost:3100` (conferir `GET /api/health`), criar
   conta e empresa MEI de exemplo (dados sintéticos).
2. Lançar receita do mês e conferir o monitor MEI (teto proporcional,
   DAS 2026) e as obrigações geradas (DAS dia 20 ajustado, DASN 31/05).
3. Calcular Simples Nacional (Anexos I–V) e conferir contra os golden
   vectors de `specs/VALIDACAO-FONTE-OFICIAL.md`.
4. Conferir estados da interface: vazio, erro de validação e
   carregamento.

## Arquitetura

- Backend Express, rotas em `src/routes/`, domínio em `src/domain/`,
  serviços em `src/services/`, schema em `src/db/schema.sql`,
  migrations em `migrations/` (nunca editar migration antiga; corrigir
  com migration nova).
- JWT com rotação de segredos, isolamento por usuário/empresa,
  histórico auditável de cálculos com a versão da regra usada.
- Interface web servida pelo próprio servidor: profissional, simples
  e funcional.
