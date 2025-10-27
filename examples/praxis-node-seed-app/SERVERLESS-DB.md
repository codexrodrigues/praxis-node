Serverless DB (Neon / Vercel Postgres)

Overview
- This seed app supports Node (pg Pool) and Serverless (Neon HTTP) drivers via env configuration.
- Migrations and seed can be executed against a remote Neon database using the same `DATABASE_URL` through Drizzle.

Drivers
- node-postgres (default):
  - Uses `pg` Pool and `drizzle-orm/node-postgres`.
  - Best for long-lived servers or local dev.
- neon-http:
  - Uses `@neondatabase/serverless` and `drizzle-orm/neon-http` (no pool, HTTP-based).
  - Suited for Vercel Serverless Functions, avoids exhausting connection limits.

Env Vars
- `DATABASE_URL`: Postgres connection URL (Neon recommended).
- `DB_DRIVER`: `node-postgres` (default) or `neon-http`.
- For Neon with `node-postgres`, set `PGSSLMODE=require`.
- If your Neon URL includes `channel_binding=require`, note it's a libpq/psql flag and is ignored by Neon HTTP client.

Where it’s wired
- `src/db/client.ts`: selects driver by `DB_DRIVER` or by presence of `neon.tech` in `DATABASE_URL`.
  - `node-postgres` → pg Pool + drizzle node-postgres.
  - `neon-http` → @neondatabase/serverless + drizzle neon-http.

Vercel
- `vercel.json` roteia todas as rotas para `api/index.ts` usando `@vercel/node` (Node 20).
- `npm run vercel-build` compila a pasta `src/` (opcional para uso local; Vercel compila `api/index.ts`).
- Recommended:
  - Use Neon’s serverless connection (`DB_DRIVER=neon-http`).
  - Set `DATABASE_URL` to the Neon connection string.
  - Be mindful of cold starts and connection timeouts; HTTP driver mitigates pool saturation.

Migrations/Seed (Neon)
- Configure `DATABASE_URL` and run:
  - `npm run db:migrate` (if using migrations folder)
  - `npm run db:seed:sql` (remote DB via `pg` executing data.sql)
- For a fresh database you can also run: `npx drizzle-kit push --config=drizzle.config.ts`.
- Drizzle config: `drizzle.config.ts` points to `src/db/schema.ts` and uses the same `DATABASE_URL`.

Push vs Migrate
- `drizzle-kit push --config=drizzle.config.ts` can create the schema directly in a fresh database.
- If prompted to rename vs create columns, choose "create column/table/index" for new items.

Notes
- If using Vercel Postgres, consider `drizzle-orm/vercel-postgres` driver and `@vercel/postgres` package similarly to Neon.
- Data Proxy options can further reduce cold start costs, but are optional.
