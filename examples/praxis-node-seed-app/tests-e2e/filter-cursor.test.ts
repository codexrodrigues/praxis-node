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

  // First page
  const r1 = await fetch(`${base}/employees/filter/cursor?size=3`, { method: 'POST', headers, body: '{}' });
  assert.strictEqual(r1.status, 200);
  const j1: any = await r1.json();
  assert.ok(j1?.data, 'should respond with { data: {...} }');
  assert.ok(Array.isArray(j1.data.content), 'data.content must be an array');
  assert.ok(j1.data.content.length <= 3, 'data.content length should be <= size');
  const next = j1.data.next;
  assert.ok(!next || typeof next === 'string', 'data.next should be a string or undefined');

  if (next) {
    // Next page via cursor
    const r2 = await fetch(`${base}/employees/filter/cursor?size=3&cursor=${encodeURIComponent(next)}`, { method: 'POST', headers, body: '{}' });
    assert.strictEqual(r2.status, 200);
    const j2: any = await r2.json();
    assert.ok(j2?.data, 'should respond with { data: {...} }');
    assert.ok(Array.isArray(j2.data.content), 'data.content must be an array');
  }

  await app.close();
  console.log('e2e:filter-cursor OK');
}

if (require.main === module) run();
