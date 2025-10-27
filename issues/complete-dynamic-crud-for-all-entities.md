# Implementar CRUD dinâmico completo para todas as entidades (seed app)

Contexto
- App: `node/examples/praxis-node-seed-app` (NestJS + Drizzle Adapter + CRUD dinâmico).
- DB: esquema em `examples/praxis-node-seed-app/drizzle/migrations/0001_init.sql:1`.
- Várias entidades já existem como módulos, mas o deploy público não expõe todas e faltam garantias de cobertura completa + testes.

Objetivo
- Implementar e validar o CRUD dinâmico completo (GET/POST padrões do `CrudController`) para TODAS as entidades do banco, com DTO/FilterDTO, mapeamentos, joins, options, schemas, autenticação e testes E2E.

Escopo
- Entidades-alvo (tabelas da migração):
  - cargos → recurso `/roles`
  - departamentos → recurso `/departments`
  - funcionarios → recurso `/employees`
  - enderecos → recurso `/addresses`
  - dependentes → recurso `/dependents`
  - folhas_pagamento → recurso `/payroll`
  - eventos_folha → recurso `/payroll-events`
  - ferias_afastamentos → recurso `/leaves`
  - historicos_salariais → recurso `/salary-history`
  - historicos_cargos → recurso `/role-history`

Endpoints padrão esperados (por recurso)
- GET `{resource}/all`
- GET `{resource}/by-ids?ids=...`
- GET `{resource}/options/by-ids?ids=...`
- POST `{resource}/filter`
- POST `{resource}/options/filter`
- POST `{resource}/filter/cursor`
- POST `{resource}/locate`
- GET `{resource}/:id`

Tarefas
- Conferir/implementar módulos dinâmicos com `createCrudResource` + `drizzleAdapter` para todos os recursos acima.
  - Ver padrões existentes (exemplos):
    - Employees: `examples/praxis-node-seed-app/src/employees/employees.module.ts:1`
    - Roles: `examples/praxis-node-seed-app/src/roles/roles.module.ts:1`
    - Payroll Events: `examples/praxis-node-seed-app/src/payroll-events/payroll-events.module.ts:1`
    - Addresses: `examples/praxis-node-seed-app/src/addresses/addresses.module.ts:1`
    - Dependents: `examples/praxis-node-seed-app/src/dependents/dependents.module.ts:1`
- Garantir `dto`, `filterDto`, `idField`, `labelField`, `columns`, `joins` (quando necessário) e `filterMeta` via `getFilterableMetadata(FilterDTO)` em cada módulo.
- Implementar `optionMapper` quando o label default não for satisfatório.
- Registrar bindings de schema automaticamente (já feito por `CrudModule.forFeature`/`createCrudResource`), e custom bindings extras quando necessário (ex.: leaves).
- Autorização e multi-tenant: usar `guards: [XTenantGuard]` em todos os módulos.
- Corrigir ordem de rotas no `CrudController` (já ajustado localmente) para que `GET /{resource}/all` e `GET /{resource}/by-ids` não colidam com `GET /{resource}/:id`.
- Atualizar o wrapper serverless, se necessário, para expor os novos recursos (o wrapper importa `AppModule`).

Testes e validação
- E2E locais (sem DB real para smoke):
  - Executar `pnpm -C examples/praxis-node-seed-app run test:e2e:schemas` (schemas/ETag) e testes que não requerem banco.
- E2E com DB:
  - Subir Postgres local e setar `DATABASE_URL`.
  - `pnpm -C examples/praxis-node-seed-app run db:push`
  - `pnpm -C examples/praxis-node-seed-app run db:seed`
  - `pnpm -C examples/praxis-node-seed-app run test:e2e:with-db`
- HTTP client (manual):
  - `docs/http/praxis-smoky.http:1` (usar ambiente `local`).
- Validação pública (smoky):
  - `bash scripts/validate-api.sh -b https://praxis-smoky.vercel.app -t demo` com `AUTH_TOKEN`.
  - Incluir chamadas para `/dependents/*` e `/addresses/*` (atualizar script se necessário).

Critérios de aceite
- Todos os recursos listados expõem os 8 endpoints padrão e retornam 200/201/204 nos caminhos felizes, 4xx adequados em erros (422 para limites, 400 validação, 404 quando cabível).
- `GET /swagger-json` contém paths de todos os recursos.
- `GET /schemas/filtered` retorna schemas para `/{resource}/filter` (request/response) com `x-ui` e `idField` quando aplicável.
- `RateLimit-*` headers presentes conforme config quando habilitado.
- Autorização: rotas protegidas requerem `Authorization: Bearer` e `X-Tenant` (exceto `/health`, `/ready`, `/swagger*`, `/`).
- Scripts e docs atualizados contemplando dependents e addresses (e demais recursos):
  - `scripts/validate-api.sh:1`
  - `docs/http/praxis-smoky.http:1`

Observações de implementação
- Seguir convenções do workspace Node (AGENTS em `node/AGENTS.md:1`).
- TypeScript 5.x, `module=commonjs`, `target=ES2022`.
- Pacotes internos via `workspace:*`.
- Build vercel: `pnpm run build:vercel`.
- Não mover lógica para a Function; manter Function JS em `node/api/index.js:1` apenas como wrapper.

Riscos/armadilhas
- Ordem de rotas no CRUD (já corrigida localmente em `packages/praxis-crud/src/crud.controller.ts:100`). Garantir que o deploy inclua a versão corrigida.
- Diferenças de driver (Neon HTTP vs pg Pool) — evitar retornos `RETURNING *` em deletes serverless; seguir padrões de Leaves.
- Divergências de migração vs schema TS — conferir `examples/praxis-node-seed-app/src/db/schema.ts:1` (se necessário) e alinhar com a migração 0001.

Entregáveis
- PR com os módulos CRUD garantidos para todas as entidades, filtros/DTOs consistentes, e testes E2E passando com DB local.
- Atualizações de scripts e docs (HTTP suite e validador curl).
- Nota de deploy para publicar no ambiente smoky.

Referências
- CRUD controller: `packages/praxis-crud/src/crud.controller.ts:100`
- Drizzle adapter: `packages/praxis-drizzle-adapter/src/index.ts:1`
- Preset (schemas/ETag/prefix): `packages/praxis-nest-preset/src/module.ts:17`, `.../schemas/schemas.controller.ts:1`
- Exemplos de módulos: employees/roles/departments/etc. no diretório `examples/praxis-node-seed-app/src`

