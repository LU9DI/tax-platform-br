# Tax Platform BR

Plataforma tributária brasileira (MEI, Simples Nacional, obrigações e
cálculos auditáveis) em Node.js + TypeScript + Express + PostgreSQL.
Repositório independente do Filtra.AI.

## Estado real (2026-12-11)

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
  **inativa** — o valor do DAS 2027 ainda não tem fonte oficial
  publicada e não foi inventado.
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
- Pendências: nome comercial ainda não escolhido/registrado; DAS-MEI
  2027 sem fonte oficial (valor não inventado); sign-off de contador
  para uso por terceiros; validação visual de uso real da interface.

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
