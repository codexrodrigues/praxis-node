import 'reflect-metadata';
import assert from 'assert';
import { NestFactory } from '@nestjs/core';
import { attachNestAppToExpress } from '@praxis/nest-preset';

export async function run() {
  process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://user:pass@localhost:5432/db';
  const { AppModule } = require('../src/app.module');
  const app = await NestFactory.create(AppModule, { logger: false });
  await attachNestAppToExpress(app);
  await app.listen(0, '127.0.0.1');
  const server = app.getHttpServer();
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 3000;
  const base = `http://127.0.0.1:${port}`;
  const headers = { 'x-tenant': 'demo', 'content-type': 'application/json' } as any;

  const r = await fetch(`${base}/employees/filter?page=0&size=5`, { method: 'POST', headers, body: '{}' });
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.headers.get('x-data-version'), '1');
  const j: any = await r.json();
  assert.ok(j && typeof j === 'object' && j.data, 'should respond with { data: {...} }');
  assert.ok(Array.isArray(j.data.content), 'data.content must be an array');
  assert.strictEqual(typeof j.data.page, 'number', 'data.page must be a number');
  assert.strictEqual(typeof j.data.size, 'number', 'data.size must be a number');
  assert.strictEqual(typeof j.data.totalElements, 'number', 'data.totalElements must be a number');

  await app.close();
  console.log('e2e:filter-envelope OK');
}

if (require.main === module) run();
