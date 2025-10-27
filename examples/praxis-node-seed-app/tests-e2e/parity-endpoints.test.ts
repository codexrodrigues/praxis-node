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
  const hdrs = { 'X-Tenant': 'demo', 'Content-Type': 'application/json', 'Accept': 'application/json' } as any;

  // all
  {
    const r = await fetch(`${base}/employees/all`, { headers: hdrs });
    assert.strictEqual(r.status, 200, 'GET /employees/all should be 200');
    await r.arrayBuffer();
  }

  // filter
  {
    const r = await fetch(`${base}/employees/filter`, { method: 'POST', headers: hdrs, body: '{}' });
    assert.strictEqual(r.status, 200, 'POST /employees/filter should be 200');
    await r.arrayBuffer();
  }

  // by-ids
  {
    const r = await fetch(`${base}/employees/by-ids?ids=1`, { headers: hdrs });
    assert.strictEqual(r.status, 200, 'GET /employees/by-ids should be 200');
    await r.arrayBuffer();
  }

  // getById (may not exist)
  {
    const r = await fetch(`${base}/employees/1`, { headers: hdrs });
    assert.ok([200, 404].includes(r.status), 'GET /employees/1 should be 200 or 404');
    await r.arrayBuffer();
  }

  // options/filter
  {
    const r = await fetch(`${base}/employees/options/filter`, { method: 'POST', headers: hdrs, body: '{}' });
    assert.strictEqual(r.status, 200, 'POST /employees/options/filter should be 200');
    await r.arrayBuffer();
  }

  // options/by-ids
  {
    const r = await fetch(`${base}/employees/options/by-ids?ids=1`, { headers: hdrs });
    assert.strictEqual(r.status, 200, 'GET /employees/options/by-ids should be 200');
    await r.arrayBuffer();
  }

  // locate (may return 200 or 501 when id not found)
  {
    const r = await fetch(`${base}/employees/locate?id=1`, { method: 'POST', headers: hdrs, body: '{}' });
    assert.ok([200, 501].includes(r.status), 'POST /employees/locate should be 200 or 501');
    await r.arrayBuffer();
  }

  // filter/cursor
  {
    const r = await fetch(`${base}/employees/filter/cursor?size=2`, { method: 'POST', headers: hdrs, body: '{}' });
    assert.strictEqual(r.status, 200, 'POST /employees/filter/cursor should be 200');
    await r.arrayBuffer();
  }

  await app.close();
  console.log('e2e:parity-endpoints (employees) OK');
}

if (require.main === module) run();

