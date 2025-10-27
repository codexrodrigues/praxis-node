import 'reflect-metadata';
import assert from 'assert';
import { NestFactory } from '@nestjs/core';
import { attachNestAppToExpress } from '@praxis/nest-preset';

export async function run() {
  process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://user:pass@localhost:5432/db';
  process.env.AUTH_DISABLED = process.env.AUTH_DISABLED || 'true';
  const { AppModule } = require('../src/app.module');
  const app = await NestFactory.create(AppModule, { logger: false });
  await attachNestAppToExpress(app);
  await app.listen(0, '127.0.0.1');
  const server = app.getHttpServer();
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 3000;
  const base = `http://127.0.0.1:${port}`;

  const headers = { 'x-tenant': 'demo', 'content-type': 'application/json' } as any;
  const r = await fetch(`${base}/payroll-events`, { method: 'POST', headers, body: '{}' });
  assert.strictEqual(r.status, 400, 'should be 400 for invalid body');
  const j: any = await r.json();
  assert.ok(j && typeof j === 'object', 'problem details must be an object');
  assert.strictEqual(j.status, 400, 'problem.status must be 400');
  assert.strictEqual(j.title, 'Bad Request');
  assert.ok(Array.isArray(j.errors) && j.errors.length >= 1, 'problem.errors should be an array');

  await app.close();
  console.log('e2e:problem-details-validation OK');
}

if (require.main === module) run();

