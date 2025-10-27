Vercel — Deploy do exemplo praxis-node-seed-app

Resumo
- Serverless Function de entrada: `api/index.ts` (Nest + ExpressAdapter).
- Runtime: Node.js 20.
- Banco: Neon (recomendado) com `DB_DRIVER=neon-http`.

Pré-requisitos
- Repositório em monorepo PNPM com `pnpm-workspace.yaml` em `node/`.
- Pacotes locais `@praxis/*` consumidos via workspace.

Configuração do Projeto na Vercel
1) Root Directory
   - Opção A (recomendada para workspaces): selecione o diretório `node/` (onde está `pnpm-workspace.yaml`).
   - Opção B (subpasta): selecione `examples/praxis-node-seed-app/` (a Vercel detecta o workspace automaticamente na maioria dos casos). Se tiver problemas de resolução de `@praxis/*`, volte para a Opção A.

2) Instalação/Build
- Package Manager: PNPM (recomendado pnpm@10; o workspace já define em `node/package.json`).
- Install Command: `pnpm install`
- Build Command: `pnpm -r run build`
     - Isso compila os pacotes `@praxis/*` (saída em `dist`) e prepara o código da função.

3) Funções/Rotas
- Se Root Directory = `node/` (recomendado): o arquivo `node/vercel.json` já roteia tudo para `api/index.ts` (wrapper) e fixa `runtime: nodejs20.x`.
- Wrapper: `node/api/index.ts` reexporta a função real em `examples/praxis-node-seed-app/api/index.ts`, garantindo detecção por Vercel.
- Se Root Directory = `examples/praxis-node-seed-app/`: o `examples/praxis-node-seed-app/vercel.json` roteia para `api/index.ts` (mas atenção às dependências workspace).

4) Variáveis de Ambiente
   - `DATABASE_URL` = URL da Neon (ex.: `postgresql://...neon.tech/neondb?sslmode=require&channel_binding=require`).
   - `DB_DRIVER` = `neon-http`.
   - `PRAXIS_AUTO_MIGRATE` = `false` (evita rodar migrations em cold start).
   - `PRAXIS_AUTO_SEED` = `false`.

5) Banco (Neon)
   - Teste a conexão localmente: `node scripts/db/test-connection-pg.js`.
   - Criar/atualizar schema: `npx drizzle-kit push --config=drizzle.config.ts`.
   - Popular dados (opcional): `npm run db:seed` (usa `scripts/db/seed-from-sql.ts` via `pg`).

Verificação Pós-Deploy
- `GET /health` → 200
- `GET /ready` → 200
- `/employees` endpoints funcionando

Acesso para testes (Agents)
- Alias público recomendado: `https://praxis-smoky.vercel.app` (sem proteção)
- Alguns previews `*.projects.vercel.app` podem exigir Vercel Deployment Protection (401 HTML). Se necessário, gere um Protection Bypass na Vercel e acesse uma vez:
  - `https://<preview-domain>/?x-vercel-set-bypass-cookie=true&x-vercel-protection-bypass=<TOKEN>`
  - Depois, use o mesmo domínio nas chamadas.
- Suite HTTP (IntelliJ): `node/docs/http/praxis-smoky.http` + `node/docs/http/http-client.env.json`
- Script curl (automação rápida): `bash node/scripts/validate-api.sh -b https://praxis-smoky.vercel.app -t demo`
- Cabeçalho obrigatório para rotas protegidas: `X-Tenant: demo`

Notas
- O app detecta `VERCEL`/`neon.tech` e define `DB_DRIVER=neon-http` se não houver override.
- `channel_binding=require` é parâmetro do libpq/psql e é ignorado no cliente HTTP; não impacta o Node.
