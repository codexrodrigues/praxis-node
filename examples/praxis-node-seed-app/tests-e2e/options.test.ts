import 'reflect-metadata';
import assert from 'assert';
import { NestFactory } from '@nestjs/core';
import { attachNestAppToExpress } from '@praxis/nest-preset';

function qs(obj: Record<string, string | string[]>) {
  const parts: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    if (Array.isArray(v)) parts.push(...v.map((item) => `${encodeURIComponent(k)}=${encodeURIComponent(item)}`));
    else parts.push(`${encodeURIComponent(k)}=${encodeURIComponent(v)}`);
  }
  return parts.join('&');
}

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

  // options/by-ids maintains order and {id,label}
  const ids = ['1', '5'];
  const r1 = await fetch(`${base}/employees/options/by-ids?${qs({ ids })}`, { headers });
  assert.strictEqual(r1.status, 200);
  const j1: any = await r1.json();
  assert.ok(Array.isArray(j1) && j1.length >= 2, 'options/by-ids returns array');
  assert.deepStrictEqual(j1.slice(0, 2).map((o: any) => String(o.id)), ids);
  assert.ok(j1[0].label && typeof j1[0].label === 'string');

  // options/filter returns page on top-level with content {id,label}
  const r2 = await fetch(`${base}/employees/options/filter?page=0&size=5`, { method: 'POST', headers, body: '{}' });
  assert.strictEqual(r2.status, 200);
  const j2: any = await r2.json();
  assert.ok(j2 && j2.content && Array.isArray(j2.content), 'options/filter returns top-level page');
  assert.ok(j2.content.length <= 5);
  assert.ok(j2.content[0] && typeof j2.content[0].id !== 'undefined' && typeof j2.content[0].label === 'string');

  await app.close();
  console.log('e2e:options OK');
}

if (require.main === module) run();
