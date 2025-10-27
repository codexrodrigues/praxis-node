import 'reflect-metadata';
import assert from 'assert';
import { NestFactory } from '@nestjs/core';
import { attachNestAppToExpress } from '@praxis/nest-preset';

export async function run() {
  process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://user:pass@localhost:5432/db';
  process.env.AUTH_DISABLED = 'true';
  process.env.RATE_LIMIT_ENABLED = 'true';
  process.env.RATE_LIMIT_MAX = '1';
  process.env.RATE_LIMIT_WINDOW_MS = '2000';

  const { AppModule } = require('../src/app.module');
  const app = await NestFactory.create(AppModule, { logger: false });
  await attachNestAppToExpress(app);
  await app.listen(0, '127.0.0.1');
  const server = app.getHttpServer();
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 3000;
  const base = `http://127.0.0.1:${port}`;

  const url = `${base}/schemas/filtered?path=/employees/all&operation=get&schemaType=response`;

  const r1 = await fetch(url);
  assert.strictEqual(r1.status, 200, 'first request should pass');
  // At least one RateLimit header should be present (set by middleware)
  const limit = r1.headers.get('ratelimit-limit');
  assert.ok(limit != null, 'RateLimit-Limit header expected');

  const r2 = await fetch(url);
  assert.strictEqual(r2.status, 429, 'second request should be rate limited');
  const retry = r2.headers.get('retry-after');
  assert.ok(retry != null, 'Retry-After header expected');
  const body: any = await r2.json();
  assert.strictEqual(body.status, 429, 'problem.status must be 429');
  assert.strictEqual(body.title, 'Too Many Requests');

  await app.close();
  console.log('e2e:rate-limit OK');
}

if (require.main === module) run();

