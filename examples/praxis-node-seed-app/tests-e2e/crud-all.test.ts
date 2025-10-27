import 'reflect-metadata';
import assert from 'assert';
import { Module, Controller } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { CrudController, CRUD_FEATURE_TOKEN, CrudDataAdapter, Pageable } from '@praxis/crud';
import { applyGlobalPrefix } from '@praxis/nest-preset';

type Emp = { id: number; fullName: string };

class StubAdapter implements CrudDataAdapter<Emp, Emp, number> {
  async findByIds(ids: number[]): Promise<Emp[]> {
    const all = StubAdapter.DATA;
    const map = new Map(all.map((e) => [e.id, e] as const));
    return ids.map((id) => map.get(id)!).filter(Boolean);
  }
  async filter(_: any, pageable: Pageable) {
    const start = (pageable.page || 0) * (pageable.size || 10);
    const end = start + (pageable.size || 10);
    const items = StubAdapter.DATA.slice(start, end);
    return { items, total: StubAdapter.DATA.length };
  }
  static DATA: Emp[] = Array.from({ length: 5 }).map((_, i) => ({ id: i + 1, fullName: `Emp ${i + 1}` }));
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
  applyGlobalPrefix(app, '/api');
  await app.listen(0, '127.0.0.1');
  const server = app.getHttpServer();
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 3000;
  const base = `http://127.0.0.1:${port}`;

  // Prefixed alias route (global prefix active)
  const url2 = `${base}/api/employees/all`;
  const r2 = await fetch(url2);
  assert.strictEqual(r2.status, 200);
  assert.strictEqual(r2.headers.get('x-data-version'), '1');
  const j2: any = await r2.json();
  assert.ok(j2?.data?.content?.length === 5);
  await app.close();
  console.log('crud-all: envelope+header (prefixed) OK');
}

if (require.main === module) run();
