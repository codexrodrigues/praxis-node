import 'reflect-metadata';
import assert from 'assert';
import { NestFactory } from '@nestjs/core';
import { attachNestAppToExpress } from '@praxis/nest-preset';

export async function run() {
  process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://user:pass@localhost:5432/db';
  const { AppModule } = require('../src/app.module');
  const app = await NestFactory.create(AppModule, { logger: false });
  await attachNestAppToExpress(app);
  await app.listen(0);
  const server = app.getHttpServer();
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 3000;
  const base = `http://127.0.0.1:${port}`;
  const headers = { 'x-tenant': 'demo', 'content-type': 'application/json' } as any;

  const r = await fetch(`${base}/employees/filter?size=5&includeIds=5&includeIds=1`, { method: 'POST', headers, body: '{}' });
  assert.strictEqual(r.status, 200);
  const j: any = await r.json();
  assert.ok(j?.data?.content, 'should respond with data.content');
  const ids = (j.data.content as any[]).map((e: any) => e.id);
  assert.strictEqual(ids[0], 5);
  assert.strictEqual(ids[1], 1);
  assert.ok(new Set(ids.slice(0, 5)).size >= 2, 'no duplication among first 5 results');

  await app.close();
  console.log('e2e:filter-include-ids OK');
}

if (require.main === module) run();
