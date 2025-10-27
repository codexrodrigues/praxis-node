import { Module } from '@nestjs/common';
import { createCrudResource, drizzleAdapter } from '@praxis/nest-starter';
import { db } from '../db/client';
import { historicosCargos, cargos, funcionarios } from '../db/schema';
import { eq } from 'drizzle-orm';
import { RoleHistoryDTO } from './role-history.dto';
import { RoleHistoryFilterDTO } from './role-history.filter.dto';
import { getFilterableMetadata } from '@praxis/nest-preset';
import { XTenantGuard } from '../security/x-tenant.guard';

const adapter = drizzleAdapter<any, RoleHistoryDTO, number>({
  db,
  table: historicosCargos,
  idColumn: historicosCargos.id,
  toDto: (row: any) => {
    const h = row?.historicos_cargos ?? row;
    const r = row?.cargos ?? undefined;
    return {
      id: h.id,
      employeeId: h.funcionarioId,
      roleId: h.cargoId,
      startDate: h.dataInicio,
      endDate: h.dataFim ?? null,
      notes: h.observacoes ?? null,
      // extra field (not in DTO type) useful for options label
      roleName: r?.nome,
    } as RoleHistoryDTO;
  },
  joins: [
    { table: funcionarios, on: eq(historicosCargos.funcionarioId, funcionarios.id) },
    { table: cargos, on: eq(historicosCargos.cargoId, cargos.id) },
  ],
  columns: {
    id: historicosCargos.id,
    employeeId: historicosCargos.funcionarioId,
    roleId: historicosCargos.cargoId,
    startDate: historicosCargos.dataInicio,
    endDate: historicosCargos.dataFim,
    notes: historicosCargos.observacoes,
    'employee.fullName': funcionarios.nomeCompleto,
    'role.name': cargos.nome,
  },
  optionMapper: (dto: any) => ({ id: dto.id, label: String(dto.roleName ?? dto.roleId) }),
  filterMeta: getFilterableMetadata(RoleHistoryFilterDTO as any),
});

@Module({
  imports: [
    createCrudResource<any, RoleHistoryDTO, number>({
      resourcePath: '/role-history',
      dto: RoleHistoryDTO,
      filterDto: RoleHistoryFilterDTO,
      idField: 'id',
      labelField: 'roleId',
      maxPageSize: 200,
      byIdsMax: 200,
      adapter,
      guards: [XTenantGuard],
    }),
  ],
  providers: [XTenantGuard],
})
export class RoleHistoryModule {}
