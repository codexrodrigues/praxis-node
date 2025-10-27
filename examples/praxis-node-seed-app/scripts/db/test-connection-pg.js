require('dotenv').config({ override: true });
const { Client } = require('pg');

(async () => {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('Missing DATABASE_URL');
  const client = new Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
  await client.connect();
  const res = await client.query('select current_database() as db, now() as now');
  console.log({ ok: true, rows: res.rows });
  await client.end();
})().catch((e) => {
  console.error('PG CONNECTION TEST FAILED:', e?.message || e);
  process.exit(1);
});
