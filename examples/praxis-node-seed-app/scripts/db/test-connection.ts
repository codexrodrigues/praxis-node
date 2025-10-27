// Load .env overriding env vars set by the host
require('dotenv').config({ override: true });
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { neon } = require('@neondatabase/serverless');

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('Missing DATABASE_URL');
  const sql = neon(url);
  const rows = await sql`select current_database() as db, now() as now`;
  console.log({ ok: true, rows });
}

main().catch((e) => {
  console.error('CONNECTION TEST FAILED:', e?.message || e);
  process.exit(1);
});
