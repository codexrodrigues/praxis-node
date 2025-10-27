# AGENTS — Diretrizes para o workspace Node

Escopo
- Este arquivo cobre todo este repositório (workspaces `packages/*` e `examples/praxis-node-seed-app`, além do wrapper serverless e configs de deploy).
- Regras daqui têm precedência sobre o AGENTS.md da raiz para arquivos dentro de `node/`.

Stack e Layout
- Workspace pnpm (v10): `node/pnpm-workspace.yaml` → `packages/*` (libs) e `examples/praxis-node-seed-app` (app de exemplo).
- Módulos internos (publicáveis):
  - `@praxis/crud` → `node/packages/praxis-crud`
  - `@praxis/drizzle-adapter` → `node/packages/praxis-drizzle-adapter`
  - `@praxis/nest-preset` → `node/packages/praxis-nest-preset`
- Exemplo NestJS + Drizzle: `examples/praxis-node-seed-app`
- Wrapper Vercel (Function única JS): `api/index.js` (entrada), `vercel.json` (rotas)

Node/TS – Convenções
- TypeScript 5.x, `module=commonjs`, `target=ES2022`, `emitDecoratorMetadata=true`, `experimentalDecorators=true`.
- `tsconfig.json` é restrito a `api/**` para evitar que a Vercel tente compilar o `src/**` do exemplo.
- Pacotes internos usam `main: dist/index.js` e `types: dist/index.d.ts`. Scripts de build: `tsc -p tsconfig.json`.
- Em `examples/*`, referencie libs internas via `"workspace:*"` (não use `file:../../`).
 - Arquivos de ambiente: `.env` não deve ser commitado. Use `.env.example` e copie localmente.
   - O `.gitignore` ignora `node/**/.env` e `node/**/.env.local`.

Build & Scripts
- Instalação (CI/dev): `pnpm -r install --no-frozen-lockfile --prod=false`
- Build libs + exemplo: `pnpm run build:vercel`
  - Implementado em `package.json`: compila `@praxis/*` e depois o exemplo.
- Apenas exemplo: `pnpm -C examples/praxis-node-seed-app run build`

Execução local (exemplo)
- Dev: `pnpm -C examples/praxis-node-seed-app dev`
- Typecheck: `pnpm -C examples/praxis-node-seed-app run typecheck`
- HTTP tests (IntelliJ): `docs/http/praxis-smoky.http` + `docs/http/http-client.env.json`
  - Segredos: use `docs/http/http-client.private.env.json` (ignorado pelo Git) para `TOKEN`.

Acesso em produção (Vercel)
- Alias público recomendado para testes: `https://praxis-smoky.vercel.app`
- Alguns domínios preview `*.projects.vercel.app` podem estar protegidos por Deployment Protection (retorna 401 HTML). Use o alias público ou um bypass token.
- Bypass (quando necessário): gere um Protection Bypass na Vercel e abra a URL uma vez para setar o cookie:
  - `https://<preview-domain>/?x-vercel-set-bypass-cookie=true&x-vercel-protection-bypass=<TOKEN>`
  - Depois, chame as rotas normalmente no mesmo host.
  - Em curl, salve o cookie e reutilize com `-c/-b cookies.txt`.

Validação via curl (script)
- Script: `scripts/validate-api.sh`
- Exemplos:
  - Público (smoky): `bash scripts/validate-api.sh -b https://praxis-smoky.vercel.app -t demo`
  - Preview protegido: `bash scripts/validate-api.sh -b https://<preview>.vercel.app --bypass-url "https://<preview>.vercel.app/?x-vercel-set-bypass-cookie=true&x-vercel-protection-bypass=<TOKEN>"`
- Saída: respostas brutas em `.artifacts/node-validate-*/` (override com `-o <pasta>`), e trechos-chave no stdout.
 - Auth opcional: exporte `AUTH_TOKEN` para enviar `Authorization: Bearer <token>` nas requisições.

Scripts úteis (workspace `node/`)
- `pnpm run build:libs` — compila `@praxis/*` em `packages/*`.
- `pnpm run build:vercel` — compila libs e depois o exemplo seed app.
- `pnpm run validate:smoky` — roda `scripts/validate-api.sh` contra `praxis-smoky` e salva em `.artifacts/`.

Vercel — Trilha S (recomendada)
- Root Directory: `node`
- Install Command: `pnpm -r install --no-frozen-lockfile --prod=false`
- Build Command: `pnpm run build:vercel`
- Output Directory: vazio (há `public/.gitkeep`)
- Function única: `api/index.js` (não use TS para a Function)
  - Importa dinamicamente `examples/praxis-node-seed-app/dist/app.module.js`
  - Chama `attachNestAppToExpress(app)` do `@praxis/nest-preset` para habilitar `/schemas/filtered`
- vercel.json: apenas `routes → api/index.js`. Evitar seção `functions` (ativa validações legadas).

Variáveis de ambiente (prod)
- `DATABASE_URL`: Neon non‑pooling, sem `channel_binding` (ex.: `...@ep-*.neon.tech/db?sslmode=require`)
- `DB_DRIVER=neon-http`
- `PRAXIS_SCHEMAS_ROUTE=/schemas/filtered` (opcional)
- `PRAXIS_AUTO_MIGRATE=false` em produção (migrações não são empacotadas)
- Rotas protegidas exigem `x-tenant` (ver `XTenantGuard`)

Banco e Migrações
- O runtime serverless não roda migrações. Aplique fora:
  - `pnpm -C examples/praxis-node-seed-app db:migrate` ou `db:push`
  - (Opcional) `db:seed:sql` (usa `pg`, não funciona com `neon-http`)
- Divergência conhecida: conferir `drizzle/migrations/0001_init.sql` vs `src/db/schema.ts`. Issue:
  - `docs/issues/verify-drizzle-migration-vs-code.md`

Padrão para novos recursos (CRUD)
1) Criar DTO e FilterDTO (em `src/<recurso>/`), com `@UiSchema` e validações `class-validator`.
2) Criar `<recurso>.module.ts` usando:
   - `CrudModule.forFeature` (resourcePath, dto, filterDto, idField, labelField)
   - `DrizzleCrudAdapter` com `db`, `table`, `idColumn`, `toDto`, `columns`, `joins` (se necessário) e `filterMeta` via `getFilterableMetadata(FilterDTO)`
   - `guards: [XTenantGuard]` quando aplicável
3) Registrar bindings para `/schemas/filtered` em `onModuleInit()`:
   - request/response para filter; response para by-ids/options, etc.
4) Adicionar blocos de teste no `docs/http/praxis-smoky.http`

Schemas (/schemas/filtered)
- Controlado pelo `@praxis/nest-preset`.
- Parâmetros obrigatórios: `path`, `operation`, `schemaType`.
- Extras: `includeInternalSchemas=true`, `idField=<nome>`.
- Para paridade com Spring, podemos registrar bindings e DTOs “pt-BR” e/ou aliases de paths.

Compatibilidade Node ↔ Spring (Plano)
- Guia do plano: `docs/issues/align-node-vs-spring-parity-plan.md`.
- Estágio 1: aliases de paths (`/api/human-resources/...`), DTOs pt-BR e `x-ui` extra.
- Estágio 2: convergência (prefixo configurável, contrato `x-ui` unificado, testes E2E de paridade).

Armadilhas conhecidas (Vercel)
- `No Output Directory named public`: resolvido por `public/.gitkeep` e Function JS.
- `ERR_PNPM_OUTDATED_LOCKFILE`: use `--no-frozen-lockfile` e `workspace:*` nas deps internas.
- `Cannot switch to pnpm@10`: defina `"packageManager": "pnpm@10.0.0"` no `package.json`.
- `tsc: command not found`: instale com `--prod=false` (devDeps) e/ou tenha `typescript` no root.
- Runtimes legados: não use `functions` no vercel.json; defina runtime via `module.exports.config` no handler.
- `reflect-metadata` ausente: mantenha em `dependencies` do `package.json` (a Function carrega na raiz).
- Conflito TS do Drizzle (`SQL<unknown>` vs `SQL<any>`): `joins.on` no adapter aceita `any` para evitar mismatch de instâncias.

Arquivos úteis
- Troubleshooting (histórico completo): `docs/deploy/vercel-node-troubleshooting.md`
- Guia de deploy (atualizado p/ Trilha S): `docs/deploy/vercel.md`
- HTTP Client (IntelliJ): `docs/http/praxis-smoky.http`, `docs/http/http-client.env.json`
- Issues abertas:
  - Migrações vs código: `docs/issues/verify-drizzle-migration-vs-code.md`
  - Paridade Node vs Spring: `docs/issues/align-node-vs-spring-parity-plan.md`

Estilo e PRs
- Mudanças devem ser mínimas e focadas. Não altere configs fora de `node/` sem motivo.
- Siga o padrão existente de nomes (camelCase em DTOs en-US; pt-BR apenas para rotas/DTOs de paridade quando solicitado).
- Evite dependências dev only no runtime da Function. Se a Function precisar, adicione no `package.json` (root do workspace).
- Sempre rode `pnpm -r install --no-frozen-lockfile --prod=false` e `pnpm run build:vercel` antes de propor mudanças de deploy.

Contato
- Se novas rotas serverless forem adicionadas, mantenha-as em JS sob `node/api/` ou garanta que o bundler não compile TS do app.
- Dúvidas sobre paridade de contrato? Comece pelo plano em `docs/issues/align-node-vs-spring-parity-plan.md`.
