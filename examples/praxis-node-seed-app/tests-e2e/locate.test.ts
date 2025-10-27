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

  const size = 5;
  const id = 10;
  const r = await fetch(`${base}/employees/locate?id=${id}&size=${size}`, { method: 'POST', headers, body: '{}' });
  assert.strictEqual(r.status, 200);
  const j: any = await r.json();
  assert.strictEqual(typeof j.position, 'number', 'locate.position must be a number');
  assert.ok(j.position >= 0, 'position should be >= 0');
  assert.strictEqual(typeof j.page, 'number', 'locate.page must be a number');
  assert.strictEqual(j.page, Math.floor(j.position / size));

  await app.close();
  console.log('e2e:locate OK');
}

if (require.main === module) run();
