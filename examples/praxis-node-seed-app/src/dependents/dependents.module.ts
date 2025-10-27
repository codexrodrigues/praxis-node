import { Module } from '@nestjs/common';
import { createCrudResource, drizzleAdapter } from '@praxis/nest-starter';
import { db } from '../db/client';
import { dependentes } from '../db/schema';
import { DependentDTO } from './dependent.dto';
import { DependentFilterDTO } from './dependent.filter.dto';
import { getFilterableMetadata } from '@praxis/nest-preset';
import { XTenantGuard } from '../security/x-tenant.guard';

const adapter = drizzleAdapter<any, DependentDTO, number>({
  db,
  table: dependentes,
  idColumn: dependentes.id,
  toDto: (row: any) => {
    const d = row?.dependentes ?? row;
    return {
      id: d.id,
      fullName: d.nomeCompleto,
      relationship: d.parentesco,
      bornAt: d.dataNascimento,
      employeeId: d.funcionarioId,
    } as DependentDTO;
  },
  columns: {
    id: dependentes.id,
    fullName: dependentes.nomeCompleto,
    relationship: dependentes.parentesco,
    bornAt: dependentes.dataNascimento,
    employeeId: dependentes.funcionarioId,
  },
  filterMeta: getFilterableMetadata(DependentFilterDTO as any),
});

@Module({
  imports: [
    createCrudResource<any, DependentDTO, number>({
      resourcePath: '/dependents',
      dto: DependentDTO,
      filterDto: DependentFilterDTO,
      idField: 'id',
      labelField: 'fullName',
      maxPageSize: 200,
      byIdsMax: 200,
      adapter,
      guards: [XTenantGuard],
    }),
  ],
  providers: [XTenantGuard],
})
export class DependentsModule {}

