Guia de Autorização — Praxis Node Seed App

Resumo
- Base pública (Vercel): https://praxis-smoky.vercel.app
- A API exige Bearer + X-Tenant (quando AUTH_ENABLED=true). Use a chave de API (ou JWT HS256).

Headers obrigatórios
- `Authorization: Bearer <TOKEN>`
- `X-Tenant: demo` (padrão do seed; requerente quando `AUTH_REQUIRE_TENANT=true`)
- Opcional: `Accept-Language: pt-BR`

Modos de Autenticação
1) API Key (recomendado para agentes)
   - Configure `AUTH_API_KEYS` (lista separada por vírgulas) ou use a chave de exemplo do repo.
   - Exemplo (repo .env.example):
     - `AUTH_API_KEYS=a2URSbHBJfN_QscTpRfr417JXQL_2h1SNxyFyqF2Y0Y`
   - Header:
     - `Authorization: Bearer a2URSbHBJfN_QscTpRfr417JXQL_2h1SNxyFyqF2Y0Y`

2) JWT HS256
   - Configure `AUTH_JWT_SECRET` (32+ bytes). Claims suportados: `exp/nbf/iat`, opcionais `iss/aud`. Com `AUTH_REQUIRE_TENANT=true`, inclua `tenant`.
   - Geração (bash + openssl):
     - `HEADER='{"alg":"HS256","typ":"JWT"}'`
     - `PAYLOAD='{"sub":"u1","tenant":"demo","exp":'$(($(date +%s)+3600))'}'`
     - `TOKEN=$(AUTH_JWT_SECRET='<SUA_CHAVE>' bash -c 'h=$(echo -n $HEADER | base64 | tr "+/" "-_" | tr -d "="); p=$(echo -n $PAYLOAD | base64 | tr "+/" "-_" | tr -d "="); s=$(printf "%s" "$h.$p" | openssl dgst -binary -sha256 -hmac "$AUTH_JWT_SECRET" | openssl base64 | tr "+/" "-_" | tr -d "="); echo "$h.$p.$s"')`

Exemplos (curl)
- Funcionários (listar):
  - `curl -i -X POST 'https://praxis-smoky.vercel.app/employees/filter?page=0&size=5' -H 'Authorization: Bearer <TOKEN>' -H 'X-Tenant: demo' -H 'Content-Type: application/json' -d '{}'`
- Férias — validar (não persiste):
  - `curl -i -X POST 'https://praxis-smoky.vercel.app/leaves/validate' -H 'Authorization: Bearer <TOKEN>' -H 'X-Tenant: demo' -H 'Content-Type: application/json' -d '{"employeeId":1,"type":"FERIAS","startDate":"2025-11-01","durationDays":10}'`
- Férias — agendar:
  - `curl -i -X POST 'https://praxis-smoky.vercel.app/leaves/schedule' -H 'Authorization: Bearer <TOKEN>' -H 'X-Tenant: demo' -H 'Content-Type: application/json' -d '{"employeeId":1,"type":"FERIAS","startDate":"2025-11-01","endDate":"2025-11-10"}'`

Schemas para geração de UI
- Endpoint de schemas: `GET /schemas/filtered`
- Exemplo (request schema do schedule):
  - `curl -i "https://praxis-smoky.vercel.app/schemas/filtered?path=/leaves/schedule&operation=post&schemaType=request" -H 'Authorization: Bearer <TOKEN>'`
- Observação: os schemas incluem `x-ui` com `controlType`, `endpoint` (para selects) e mensagens; o front deve ler esses metadados.

Integração no Front (exemplos rápidos)
- fetch (Next/React):
  ```ts
  const BASE = 'https://praxis-smoky.vercel.app';
  const TOKEN = process.env.NEXT_PUBLIC_PAX_API_KEY!; // ou JWT
  const hdrs = { 'Authorization': `Bearer ${TOKEN}`, 'X-Tenant': 'demo', 'Content-Type': 'application/json' };
  const resp = await fetch(`${BASE}/leaves/schedule`, { method: 'POST', headers: hdrs, body: JSON.stringify({ employeeId: 1, type: 'FERIAS', startDate: '2025-11-01', endDate: '2025-11-10' }) });
  ```
- Angular (interceptor simplificado):
  ```ts
  export const authInterceptor: HttpInterceptorFn = (req, next) => {
    const token = environment.praxisApiKey; // ou pegar do storage
    const cloned = req.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`,
        'X-Tenant': 'demo',
      },
    });
    return next(cloned);
  };
  ```

Local vs Vercel
- Vercel: `AUTH_ENABLED=true` por padrão; use API Key ou JWT.
- Local: pode desabilitar auth (`AUTH_ENABLED=false`) ou configurar uma API Key/secret em `.env`.

Rate Limiting
- Padrão: 60 requisições / 60s. Headers `RateLimit-*` podem ser retornados. Ajuste via vars `RATE_LIMIT_*`.

Solução de Problemas
- 401 `missing_bearer_token`: faltou o header `Authorization`.
- 401 `invalid_token`: token inválido/assinatura incorreta.
- 403 `tenant_mismatch`: `X-Tenant` difere do claim `tenant` do JWT (quando exigido).
- Use `node/scripts/validate-api.sh -b https://praxis-smoky.vercel.app -t demo` para uma checagem rápida (suporta cookies de bypass de previews Vercel com `--bypass-url`).

