import 'reflect-metadata';
import { Module, Controller } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { CrudController, CRUD_FEATURE_TOKEN, CrudDataAdapter, Pageable } from '@praxis/crud';
import { applyGlobalPrefix } from '@praxis/nest-preset';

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
  static DATA: Emp[] = Array.from({ length: 42 }).map((_, i) => ({ id: i + 1, fullName: `Emp ${i + 1}` }));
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

async function main() {
  const app = await NestFactory.create(AppModule, { logger: false });
  if (process.env.PRAXIS_API_PREFIX) {
    applyGlobalPrefix(app, process.env.PRAXIS_API_PREFIX);
  }
  const port = process.env.PORT ? Number(process.env.PORT) : 3002;
  await app.listen(port, '127.0.0.1');
  // eslint-disable-next-line no-console
  console.log(`crud-server listening on http://127.0.0.1:${port}`);
}

main();
