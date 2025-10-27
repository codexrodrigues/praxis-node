import 'dotenv/config';

async function run() {
  // Seed via SQL (data.sql) for Neon/remote DBs.
  // eslint-disable-next-line no-console
  console.log('Use `npm run db:seed:sql` para importar o data.sql (Java) usando a DATABASE_URL atual.');
  process.exit(0);
}

run().catch((err) => { console.error(err); process.exit(1); });
