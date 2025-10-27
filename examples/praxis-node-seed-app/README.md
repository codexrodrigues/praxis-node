Praxis Node Seed App — Postgres (Drizzle) + Neon

Visão Geral
- Espelha o schema/dados do exemplo Java usando Drizzle ORM com Postgres.
- Fonte da verdade do seed: examples/praxis-backend-libs-sample-app/src/main/resources/data.sql
- Endpoints (Nest + @praxis/crud):
  - /employees, /departments, /roles
  - /dependents, /addresses
- /payroll, /payroll-events
  - /leaves (ferias_afastamentos)
  - /salary-history (historicos_salariais)
  - /role-history (historicos_cargos)

Requisitos
- Node 20+ e npm/pnpm.
- Banco remoto Neon (ou compatível) e URL de conexão.

Configuração de Ambiente (Neon)
- Copie `.env.example` para `.env` e ajuste:
  - `DATABASE_URL=postgresql://<user>:<password>@<host-pooler>.neon.tech/<db>?sslmode=require&channel_binding=require`
  - `DB_DRIVER=neon-http` (recomendado; o app detecta `neon.tech` e seleciona automático se não definir).
  - Se preferir `node-postgres` com Neon: `DB_DRIVER=node-postgres` e `PGSSLMODE=require`.

Neon — Fluxo de Trabalho
- Teste rápido de conexão:
  - `node scripts/db/test-connection-pg.js` — imprime `{ ok: true, rows: [...] }` se OK.
- Aplicar schema (se banco vazio):
  - `npx drizzle-kit push --config=drizzle.config.ts`
  - Se aparecer prompt (rename vs create), escolha “create column” ao iniciar do zero.
- Seed (opcional):
  - `npm run db:seed` ou `npm run db:seed:sql` — executa `data.sql` via `pg`, respeitando `DATABASE_URL`.

Executar a API
- Desenvolvimento: `npm run dev` — carrega `.env` automaticamente (dotenv).
- Headers: rotas protegidas exigem `x-tenant: <tenant>`.
- Health/Readiness: `/health` e `/ready` retornam 200.

Prefixo de API (opcional)
- O preset `@praxis/nest-preset` agora suporta `PRAXIS_API_PREFIX` para alinhar caminhos com o Spring.
- Defina `PRAXIS_API_PREFIX` no `.env` (ex.: `/api`) ou use `applyGlobalPrefix(app, '/api')` no bootstrap.
- O endpoint `schemas/filtered` aceita `path` com ou sem o prefixo; o resolver normaliza internamente.

Headers & ETag
- ETag normalizado opcionalmente: defina `PRAXIS_ETAG_NORMALIZE_PATH=true` para produzir o mesmo `ETag`/`X-Schema-Hash` em paths com e sem prefixo.
- Exemplos:
  - `curl -i "http://localhost:3000/schemas/filtered?path=/employees/all&operation=get&schemaType=response"`
- `PRAXIS_API_PREFIX=/api PRAXIS_ETAG_NORMALIZE_PATH=true curl -i "http://localhost:3000/schemas/filtered?path=/api/employees/all&operation=get&schemaType=response"`
  - Cache condicional (304):
    - `ET=$(curl -si "http://localhost:3000/schemas/filtered?path=/employees/all&operation=get&schemaType=response" | awk -F': ' '/^ETag:/ {print $2}' | tr -d '\r')`
    - `curl -i -H "If-None-Match: $ET" "http://localhost:3000/schemas/filtered?path=/employees/all&operation=get&schemaType=response"`

Schema & Modelagem
- Tabelas: cargos, departamentos, enderecos, funcionarios, dependentes, folhas_pagamento, eventos_folha, ferias_afastamentos.
- Definições Drizzle em `src/db/schema.ts`.
- EmployeeDTO (map principal):
  - `funcionarios.nome_completo → fullName`
  - `funcionarios.email → email`
  - `funcionarios.data_admissao → hiredAt`
  - `funcionarios.departamento_id → departmentId`
  - Join alias: `department.name → departamentos.nome`

Selects (options)
- Campos terminados em `Id` geralmente apontam para endpoints de options `/{recurso}/options/filter`.
- Esses endpoints retornam `OptionDTO { id, label }`, que o front (praxis-ui-workspace) entende por padrão.
- Portanto, não é necessário configurar `valueField`/`displayField` nos selects quando usar `endpoint: '/{recurso}/options/filter'`.
- Use `valueField`/`displayField` apenas quando o payload de options tiver chaves diferentes de `{ id, label }`.

Serverless/Neon — Notas
- Driver: `neon-http` reduz esgotamento de conexões (Vercel Functions, etc.).
- `channel_binding=require` é parâmetro do libpq/psql e é ignorado pelo cliente HTTP; não afeta o Node.
- Para `node-postgres` com Neon, use `PGSSLMODE=require`.
- Auto-seed do `data.sql` não roda no modo `neon-http` no bootstrap; use `npm run db:seed`/`db:seed:sql` se precisar popular.

Comandos Disponíveis
- `npm run db:push` — cria/atualiza schema a partir do Drizzle (usa a `DATABASE_URL`).
- `npm run db:migrate` — aplica migrações (diretório `drizzle/migrations`).
- `npm run db:seed`/`db:seed:sql` — seed via Node/pg usando `DATABASE_URL` (útil para Neon).
- `npm run dev` — inicia API em dev.

Solução de Problemas
- `ECONNREFUSED 127.0.0.1:5432`:
  - Confirme que `DATABASE_URL` aponta para o host da Neon (não `127.0.0.1`).
  - Reinicie o processo/terminal para limpar variáveis exportadas.
- Prompt ao aplicar `push` (rename):
  - Em bancos vazios, escolha “create column/table/index” para itens novos.
- Driver HTTP falha de rede:
  - Troque temporariamente para `DB_DRIVER=node-postgres` para validar conectividade.

Deploy na Vercel
- Ver `docs/deploy/vercel.md` para variáveis e `vercel.json`.
- Todas as rotas passam por `api/index.ts`.

Erros e Problem Details
- A API padroniza respostas de erro no formato Problem Details (RFC 7807).
- Estrutura: `{ "type": string, "title": string, "status": number, "detail"?: any, "instance"?: string, "code"?: string, "errors"?: any }`.
- Exemplos:
  - 401 Unauthorized (auth): `{ "type":"https://httpstatuses.io/401","title":"Unauthorized","status":401,"detail":"missing_bearer_token","code":"missing_bearer_token" }`
  - 400 Bad Request (validação): `{ "type":"https://httpstatuses.io/400","title":"Bad Request","status":400,"detail":"Validation failed","errors":["property x should not exist", ...] }`
  - 403 Forbidden (tenant mismatch): `{ "title":"Forbidden","status":403,"detail":"tenant_mismatch","code":"tenant_mismatch" }`
  - 404 Not Found: `{ "title":"Not Found","status":404,"detail":"..." }`
- O cabeçalho `WWW-Authenticate` é enviado em erros 401 quando aplicável.
- Validações automáticas via `ValidationPipe` global (whitelist, forbidNonWhitelisted, transform).

201 Created e Location
- POST que criam recursos retornam `201 Created` com cabeçalho `Location` apontando para a URL canônica de leitura:
  - `POST /payroll-events` → `Location: /payroll-events/by-ids?ids={id}`
  - `POST /leaves/schedule` → `Location: /leaves/by-ids?ids={id}`
- O corpo também retorna o DTO criado para conveniência do cliente.

Check-list de Aceite
- Schema confere com `data.sql` (tabelas/colunas/FKs).
- Seed preserva IDs e dados do `data.sql`.
- Endpoints:
  - POST /employees/filter → `{ data: { content, page, size, totalElements } }` e respeita `includeIds`.
  - POST /employees/locate → `{ position, page, size }` coerente com sort/size.
  - POST /employees/filter/cursor → `{ data: { content, next } }` com cursor base64 válido.
  - /employees/options e /employees/options/by-ids → `{id,label}` (label=fullName), preserva ordem de IDs.
  - Limites: 422 para `size` > maxPageSize e by-ids > byIdsMax.
  - `/health` responde 200
- `/ready` responde 200

Tarefas em aberto
- Implementar recursos CRUD faltantes do migration inicial: veja `node/issues/seed-app-implement-missing-crud-0001.md`.
- Arquivos de teste HTTP (IntelliJ): `node/docs/http/praxis-smoky.http` e `node/docs/http/http-client.env.json`.
- Validação via curl: `bash node/scripts/validate-api.sh -b https://praxis-smoky.vercel.app -t demo`

Endpoints de atualização (disparam históricos)
- PATCH `/employees/{id}/salary` — body `{ "salary": number, "reason"?: string }`
  - Validações: `salary > 0`; `id` numérico; 404 quando `id` não existir.
  - Efeito: `UPDATE funcionarios SET salario = :salary WHERE id = :id`.
  - Resposta: `200 OK` com `EmployeeDTO` atualizado.
- PATCH `/employees/{id}/role` — body `{ "roleId": number, "notes"?: string }`
  - Validações: `roleId` deve existir em `cargos.id`; `id` numérico; 404 quando `id` não existir.
  - Efeito: `UPDATE funcionarios SET cargo_id = :roleId WHERE id = :id`.
  - Resposta: `200 OK` com `EmployeeDTO` atualizado.

Exemplos (local)
```
curl -i -X PATCH 'http://localhost:3000/employees/1/salary' \
  -H 'X-Tenant: demo' -H 'Content-Type: application/json' \
  -d '{"salary":95000,"reason":"Ajuste anual"}'

curl -i -X POST 'http://localhost:3000/salary-history/filter?page=0&size=5' \
  -H 'X-Tenant: demo' -H 'Content-Type: application/json' \
  -d '{"employeeId":1}'

curl -i -X PATCH 'http://localhost:3000/employees/1/role' \
  -H 'X-Tenant: demo' -H 'Content-Type: application/json' \
  -d '{"roleId":2,"notes":"Promoção"}'

curl -i -X POST 'http://localhost:3000/role-history/filter?page=0&size=5' \
  -H 'X-Tenant: demo' -H 'Content-Type: application/json' \
  -d '{"employeeId":1}'
```

Mutations em eventos de folha (recalcula totais por trigger)
- POST `/payroll-events` — body `{ description, type: 'ADICIONAL'|'DESCONTO', amount, payrollId }`
- PATCH `/payroll-events/{id}` — body parcial (mesmas validações)
- DELETE `/payroll-events/{id}`
- Recalcular totais: migração `drizzle/migrations/0004_eventos_folha_recalc_triggers.sql` cria função/trigger que atualiza `folhas_pagamento.total_descontos` e `salario_liquido` a cada INSERT/UPDATE/DELETE em `eventos_folha`.


## Rate limiting
- A API aplica rate limiting global via Express (express-rate-limit).
- Padrões: janela 60s e 100 requisições por IP (ou por IP+tenant quando habilitado).
- Ajuste via variáveis de ambiente:
  - `RATE_LIMIT_ENABLED` (default: `true`)
  - `RATE_LIMIT_WINDOW_MS` (default: `60000`)
  - `RATE_LIMIT_MAX` (default: `100`)
  - `RATE_LIMIT_PER_TENANT` (default: `false`)
- `RATE_LIMIT_TRUST_PROXY` (default: `1`)
- Exceções: `/health`, `/ready` e `/swagger` são ignorados pelo rate limit.
 - Resposta quando o limite é excedido: `429 Too Many Requests` no formato Problem Details, com cabeçalhos `RateLimit-*` e `Retry-After`.

## Auth (Bearer)
Para um guia prático de uso em agentes/front, veja `docs/authorization-guide.md`.
- Proteção rápida via middleware Express no wrapper da Vercel e no bootstrap local.
- Modos suportados:
  - API Key estática: `Authorization: Bearer <api_key>` com `AUTH_API_KEYS` (lista separada por vírgulas).
  - JWT HS256: `Authorization: Bearer <jwt>` assinado com `AUTH_JWT_SECRET` (32+ bytes). Valida `exp/nbf/iat` (+ tolerância), e opcionalmente `iss/aud`.
- Tenant: quando `AUTH_REQUIRE_TENANT=true` (padrão), exige claim `tenant` no token; se `X-Tenant` vier no header, deve corresponder. Se `X-Tenant` estiver ausente e o token tiver o claim, o middleware injeta o header para downstream.
- Variáveis de ambiente:
  - `AUTH_ENABLED` (default: `true` na Vercel; local pode ser `false`)
  - `AUTH_API_KEYS` (ex.: `key1,key2`)
  - `AUTH_JWT_SECRET`
  - `AUTH_ISSUER`, `AUTH_AUDIENCE` (opcionais)
  - `AUTH_REQUIRE_TENANT=true`, `AUTH_TENANT_CLAIM=tenant`
  - `AUTH_CLOCK_TOLERANCE_SEC=5`
- Exceções: `/health` e `/ready` permanecem públicos.
- Exemplo (API Key):
```
curl -i 'http://localhost:3000/employees/all' \
  -H 'Authorization: Bearer key1' -H 'X-Tenant: demo'
```
- Exemplo (JWT HS256):
```
HEADER='{"alg":"HS256","typ":"JWT"}'
PAYLOAD='{"sub":"u1","tenant":"demo","exp":'$((`date +%s`+3600))'}'
tok() { h=$(echo -n $HEADER | base64 | tr '+/' '-_' | tr -d '='); p=$(echo -n $PAYLOAD | base64 | tr '+/' '-_' | tr -d '='); s=$(printf '%s' "$h.$p" | openssl dgst -binary -sha256 -hmac "$AUTH_JWT_SECRET" | openssl base64 | tr '+/' '-_' | tr -d '='); echo "$h.$p.$s"; }
TOKEN=$(AUTH_JWT_SECRET='change-me' bash -c tok)
curl -i 'http://localhost:3000/employees/all' \
  -H "Authorization: Bearer $TOKEN" -H 'X-Tenant: demo'
```
