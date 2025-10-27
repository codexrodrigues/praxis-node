import 'reflect-metadata';
import assert from 'assert';
import { NestFactory } from '@nestjs/core';
import { attachNestAppToExpress } from '@praxis/nest-preset';

export async function run() {
  // Requires a real database; intended to run via `npm run test:e2e:with-db`
  if (!process.env.DATABASE_URL) {
    console.warn('SKIP leaves-delete: DATABASE_URL not set');
    return;
  }

  const { AppModule } = require('../src/app.module');
  const app = await NestFactory.create(AppModule, { logger: false });
  await attachNestAppToExpress(app);
  await app.listen(0, '127.0.0.1');
  const server = app.getHttpServer();
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 3000;
  const base = `http://127.0.0.1:${port}`;
  const headers = { 'x-tenant': 'demo', 'content-type': 'application/json' } as any;

  // 1) Create a leave via schedule
  const createBody = {
    employeeId: 1,
    type: 'FERIAS',
    startDate: '2025-11-01',
    endDate: '2025-11-10',
  };
  const rCreate = await fetch(`${base}/leaves/schedule`, { method: 'POST', headers, body: JSON.stringify(createBody) });
  assert.strictEqual(rCreate.status, 201, 'schedule should return 201 Created');
  const created: any = await rCreate.json();
  assert.ok(created && typeof created.id === 'number', 'schedule must return created DTO with id');

  const id = created.id as number;

  // 2) Confirm it exists via by-ids
  const rCheck1 = await fetch(`${base}/leaves/by-ids?ids=${encodeURIComponent(String(id))}`, { headers });
  assert.strictEqual(rCheck1.status, 200, 'by-ids should return 200');
  const arr1: any = await rCheck1.json();
  assert.ok(Array.isArray(arr1), 'by-ids should return an array');
  assert.ok(arr1.find((e: any) => Number(e.id) === id), 'created id should be retrievable via by-ids');

  // 3) Delete it
  const rDel = await fetch(`${base}/leaves/${id}`, { method: 'DELETE', headers });
  assert.strictEqual(rDel.status, 204, 'delete should return 204 No Content');
  const bodyAfterDelete = await rDel.text();
  assert.strictEqual(bodyAfterDelete, '', '204 response body should be empty');

  // 4) Confirm it no longer exists
  const rCheck2 = await fetch(`${base}/leaves/by-ids?ids=${encodeURIComponent(String(id))}`, { headers });
  assert.strictEqual(rCheck2.status, 200, 'by-ids after delete should return 200');
  const arr2: any = await rCheck2.json();
  assert.ok(Array.isArray(arr2) && !arr2.find((e: any) => Number(e.id) === id), 'deleted id must not be present');

  // 5) Deleting a non-existent id returns 404
  const rDelMissing = await fetch(`${base}/leaves/999999`, { method: 'DELETE', headers });
  assert.strictEqual(rDelMissing.status, 404, 'missing delete should return 404 Not Found');

  await app.close();
  console.log('e2e:leaves-delete create→204→absent→404 OK');
}

if (require.main === module) run();

