import 'reflect-metadata';
import assert from 'assert';
import { NestFactory } from '@nestjs/core';
import { attachNestAppToExpress } from '@praxis/nest-preset';

function qs(obj: Record<string, string | string[]>) {
  const parts: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    if (Array.isArray(v)) {
      for (const item of v) parts.push(`${encodeURIComponent(k)}=${encodeURIComponent(item)}`);
    } else {
      parts.push(`${encodeURIComponent(k)}=${encodeURIComponent(v)}`);
    }
  }
  return parts.join('&');
}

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

  const many = Array.from({ length: 201 }, (_, i) => String(i + 1));
  const urlByIds = `${base}/employees/by-ids?${qs({ ids: many })}`;
  const r1 = await fetch(urlByIds, { headers });
  assert.strictEqual(r1.status, 422, 'by-ids should 422 when exceeding limit');
  await r1.arrayBuffer();

  const urlOptByIds = `${base}/employees/options/by-ids?${qs({ ids: many })}`;
  const r2 = await fetch(urlOptByIds, { headers });
  assert.strictEqual(r2.status, 422, 'options/by-ids should 422 when exceeding limit');
  await r2.arrayBuffer();

  const urlFilter = `${base}/employees/filter?page=0&size=99999`;
  const r3 = await fetch(urlFilter, { method: 'POST', headers, body: '{}' });
  assert.strictEqual(r3.status, 422, 'filter should 422 when size exceeds limit');
  await r3.arrayBuffer();

  await app.close();
  console.log('e2e:crud-limits (422) OK');
}

if (require.main === module) run();
