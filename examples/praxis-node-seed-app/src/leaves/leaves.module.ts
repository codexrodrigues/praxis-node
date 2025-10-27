import { Module } from '@nestjs/common';
import { createCrudResource, drizzleAdapter } from '@praxis/nest-starter';
import { db } from '../db/client';
import { feriasAfastamentos, funcionarios } from '../db/schema';
import { eq } from 'drizzle-orm';
import { LeaveDTO } from './leave.dto';
import { LeaveFilterDTO } from './leave.filter.dto';
import { getFilterableMetadata } from '@praxis/nest-preset';
import { XTenantGuard } from '../security/x-tenant.guard';
import * as preset from '@praxis/nest-preset';
import { LeavesMutationsController } from './leaves.mutations.controller';
import { LeavesService } from './leaves.service';
import { ScheduleLeaveDTO } from './schedule-leave.dto';
import { ValidateLeaveDTO } from './validate-leave.dto';

const adapter = drizzleAdapter<any, LeaveDTO, number>({
  db,
  table: feriasAfastamentos,
  idColumn: feriasAfastamentos.id,
  toDto: (row: any) => {
    const f = row?.ferias_afastamentos ?? row;
    return {
      id: f.id,
      type: f.tipo,
      startDate: f.dataInicio,
      endDate: f.dataFim,
      notes: f.observacoes ?? undefined,
      employeeId: f.funcionarioId,
    } as LeaveDTO;
  },
  optionMapper: (dto: LeaveDTO) => ({ id: dto.id, label: `${dto.type} ${dto.startDate}→${dto.endDate}` }),
  relationHints: {
    employee: { table: funcionarios, on: eq(feriasAfastamentos.funcionarioId, funcionarios.id) },
  },
  columns: {
    id: feriasAfastamentos.id,
    type: feriasAfastamentos.tipo,
    startDate: feriasAfastamentos.dataInicio,
    endDate: feriasAfastamentos.dataFim,
    notes: feriasAfastamentos.observacoes,
    employeeId: feriasAfastamentos.funcionarioId,
    'employee.fullName': funcionarios.nomeCompleto,
  },
  filterMeta: getFilterableMetadata(LeaveFilterDTO as any),
});

@Module({
  imports: [
    createCrudResource<any, LeaveDTO, number>({
      resourcePath: '/leaves',
      dto: LeaveDTO,
      filterDto: LeaveFilterDTO,
      idField: 'id',
      labelField: 'type',
      maxPageSize: 200,
      byIdsMax: 200,
      adapter,
      guards: [XTenantGuard],
    }),
  ],
  controllers: [LeavesMutationsController],
  providers: [XTenantGuard, LeavesService],
})
export class LeavesModule {}

// Register schema bindings for custom routes used by the dynamic UI
// These are evaluated at module load time
preset.registerSchemaBinding({ path: '/leaves/schedule', operation: 'post', schemaType: 'request', dto: ScheduleLeaveDTO });
preset.registerSchemaBinding({ path: '/leaves/schedule', operation: 'post', schemaType: 'response', dto: LeaveDTO, idField: 'id' });
preset.registerSchemaBinding({ path: '/leaves/validate', operation: 'post', schemaType: 'request', dto: ValidateLeaveDTO });
