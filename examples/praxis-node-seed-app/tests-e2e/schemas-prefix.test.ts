import 'reflect-metadata';
import assert from 'assert';
import { NestFactory } from '@nestjs/core';
import { attachNestAppToExpress } from '@praxis/nest-preset';

export async function run() {
  process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://user:pass@localhost:5432/db';
  process.env.PRAXIS_API_PREFIX = process.env.PRAXIS_API_PREFIX || '/api';
  const { AppModule } = require('../src/app.module');
  const app = await NestFactory.create(AppModule, { logger: false });
  await attachNestAppToExpress(app);
  await app.listen(0);
  const server = app.getHttpServer();
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 3000;
  const base = `http://127.0.0.1:${port}`;

  const url = `${base}${process.env.PRAXIS_SCHEMAS_ROUTE || '/schemas/filtered'}?path=${encodeURIComponent('/api/employees/filter')}&operation=post&schemaType=request`;
  const r1 = await fetch(url);
  assert.strictEqual(r1.status, 200, 'first should be 200');
  const etag = r1.headers.get('etag');
  assert.ok(etag, 'should have ETag');
  await r1.arrayBuffer();
  const r2 = await fetch(url, { headers: { 'If-None-Match': etag! } });
  assert.strictEqual(r2.status, 304, 'second should be 304');
  await app.close();
  console.log('e2e:schemas+prefix 200→304 OK');
}

if (require.main === module) run();
