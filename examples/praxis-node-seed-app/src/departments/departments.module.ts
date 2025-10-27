import { Module } from '@nestjs/common';
import { createCrudResource, drizzleAdapter } from '@praxis/nest-starter';
import { db } from '../db/client';
import { departamentos } from '../db/schema';
import { DepartmentDTO } from './department.dto';
import { DepartmentFilterDTO } from './department.filter.dto';
import { getFilterableMetadata } from '@praxis/nest-preset';
import { XTenantGuard } from '../security/x-tenant.guard';

const adapter = drizzleAdapter<any, DepartmentDTO, number>({
  db,
  table: departamentos,
  idColumn: departamentos.id,
  toDto: (row: any) => {
    const d = row?.departamentos ?? row;
    return {
      id: d.id,
      name: d.nome,
      code: d.codigo,
      headId: d.responsavelId ?? null,
    };
  },
  columns: {
    id: departamentos.id,
    name: departamentos.nome,
    code: departamentos.codigo,
    headId: departamentos.responsavelId,
  },
  filterMeta: getFilterableMetadata(DepartmentFilterDTO as any),
});

@Module({
  imports: [
    createCrudResource<any, DepartmentDTO, number>({
      resourcePath: '/departments',
      dto: DepartmentDTO,
      filterDto: DepartmentFilterDTO,
      idField: 'id',
      labelField: 'name',
      maxPageSize: 200,
      byIdsMax: 200,
      adapter,
      guards: [XTenantGuard],
    }),
  ],
  providers: [XTenantGuard],
})
export class DepartmentsModule {}
