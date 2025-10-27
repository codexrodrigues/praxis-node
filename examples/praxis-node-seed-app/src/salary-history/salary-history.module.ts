import { Module } from '@nestjs/common';
import { createCrudResource, drizzleAdapter } from '@praxis/nest-starter';
import { db } from '../db/client';
import { historicosSalariais, funcionarios } from '../db/schema';
import { eq } from 'drizzle-orm';
import { SalaryHistoryDTO } from './salary-history.dto';
import { SalaryHistoryFilterDTO } from './salary-history.filter.dto';
import { getFilterableMetadata } from '@praxis/nest-preset';
import { XTenantGuard } from '../security/x-tenant.guard';

const adapter = drizzleAdapter<any, SalaryHistoryDTO, number>({
  db,
  table: historicosSalariais,
  idColumn: historicosSalariais.id,
  toDto: (row: any) => {
    const h = row?.historicos_salariais ?? row;
    return {
      id: h.id,
      employeeId: h.funcionarioId,
      salary: Number(h.salario),
      startDate: h.dataInicio,
      endDate: h.dataFim ?? null,
      reason: h.motivo ?? null,
    } as SalaryHistoryDTO;
  },
  optionMapper: (dto: SalaryHistoryDTO) => ({ id: dto.id, label: `R$ ${dto.salary} (${dto.startDate})` }),
  joins: [
    { table: funcionarios, on: eq(historicosSalariais.funcionarioId, funcionarios.id) },
  ],
  columns: {
    id: historicosSalariais.id,
    employeeId: historicosSalariais.funcionarioId,
    salary: historicosSalariais.salario,
    startDate: historicosSalariais.dataInicio,
    endDate: historicosSalariais.dataFim,
    reason: historicosSalariais.motivo,
    'employee.fullName': funcionarios.nomeCompleto,
  },
  filterMeta: getFilterableMetadata(SalaryHistoryFilterDTO as any),
});

@Module({
  imports: [
    createCrudResource<any, SalaryHistoryDTO, number>({
      resourcePath: '/salary-history',
      dto: SalaryHistoryDTO,
      filterDto: SalaryHistoryFilterDTO,
      idField: 'id',
      labelField: 'salary',
      maxPageSize: 200,
      byIdsMax: 200,
      adapter,
      guards: [XTenantGuard],
    }),
  ],
  providers: [XTenantGuard],
})
export class SalaryHistoryModule {}
