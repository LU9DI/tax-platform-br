# Tax Platform BR

Plataforma tributária brasileira para pessoas físicas e contadores, preparada para regras e serviços fiscais.

## Arquitetura
- Repositório independente
- Backend Node.js + TypeScript + Express
- PostgreSQL próprio
- JWT com rotação de segredos
- Segurança, métricas e retry desacoplados do domínio
- Frontend e deployment próprios

## Isolamento
Não depende do runtime, banco, domínio ou regras do Filtra.AI. A fundação genérica é independente.

## Testes
- `npm test` — suíte completa; testes de integração com banco pulam sem `TAX_TEST_DATABASE_URL`.
- `npm run test:integration` — suíte completa contra PostgreSQL real, sem nenhum skip permitido:
  usa `TAX_TEST_DATABASE_URL`/`DATABASE_URL` (banco descartável) ou sobe um container
  efêmero `postgres:16` via Docker, aplica baseline + migrations do zero e falha se
  qualquer teste pular. É o comando que o CI executa. Ver `specs/014-integration-tests-db/`.
