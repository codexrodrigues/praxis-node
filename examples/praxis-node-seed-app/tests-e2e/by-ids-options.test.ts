import 'reflect-metadata';
import assert from 'assert';
import { Module, Controller } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { CrudController, CRUD_FEATURE_TOKEN, CrudDataAdapter, Pageable } from '@praxis/crud';

type Emp = { id: number; fullName: string };

class StubAdapter implements CrudDataAdapter<Emp, Emp, number> {
  async findByIds(ids: (number | string)[]): Promise<Emp[]> {
    const map = new Map(StubAdapter.DATA.map((e) => [e.id, e] as const));
    const norm = (v: any) => (typeof v === 'string' ? Number(v) : v);
    return ids.map((id) => map.get(norm(id))!).filter(Boolean);
  }
  async filter(_: any, pageable: Pageable) {
    const p = Math.max(0, Number(pageable.page) || 0);
    const s = Math.max(1, Number(pageable.size) || 10);
    const start = p * s;
    const end = start + s;
    const items = StubAdapter.DATA.slice(start, end);
    return { items, total: StubAdapter.DATA.length };
  }
  static DATA: Emp[] = Array.from({ length: 6 }).map((_, i) => ({ id: i + 1, fullName: `Emp ${i + 1}` }));
}

@Controller('employees')
class EmployeesController extends CrudController<Emp, Emp, number> {}

@Module({
  controllers: [EmployeesController],
  providers: [
    {
      provide: CRUD_FEATURE_TOKEN,
      useValue: {
        adapter: new StubAdapter(),
        idField: 'id',
        labelField: 'fullName',
        maxPageSize: 200,
        byIdsMax: 200,
        compatResponseEnvelope: 'java',
      },
    },
  ],
})
class AppModule {}

export async function run() {
  const app = await NestFactory.create(AppModule, { logger: false });
  await app.listen(0, '127.0.0.1');
  const server = app.getHttpServer();
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 3000;
  const base = `http://127.0.0.1:${port}`;

  const ids = '3,1,2';
  const r1 = await fetch(`${base}/employees/by-ids?ids=${ids}`);
  assert.strictEqual(r1.status, 200);
  assert.strictEqual(r1.headers.get('x-data-version'), '1');
  const a1 = (await r1.json()) as Emp[];
  assert.deepStrictEqual(a1.map((e) => e.id), [3, 1, 2]);

  const r2 = await fetch(`${base}/employees/options/by-ids?ids=${ids}`);
  assert.strictEqual(r2.status, 200);
  assert.strictEqual(r2.headers.get('x-data-version'), '1');
  const a2 = (await r2.json()) as { id: number; label: string }[];
  assert.deepStrictEqual(a2.map((o) => o.id), [3, 1, 2]);

  await app.close();
  console.log('by-ids + options/by-ids: order+header OK');
}

if (require.main === module) run();
