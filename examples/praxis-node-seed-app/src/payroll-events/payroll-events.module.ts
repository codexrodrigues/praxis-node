import { Module } from '@nestjs/common';
import { createCrudResource, drizzleAdapter } from '@praxis/nest-starter';
import { db } from '../db/client';
import { eventosFolha } from '../db/schema';
import { PayrollEventDTO } from './payroll-event.dto';
import { PayrollEventFilterDTO } from './payroll-event.filter.dto';
import { getFilterableMetadata } from '@praxis/nest-preset';
import { XTenantGuard } from '../security/x-tenant.guard';
import { PayrollEventsMutationsController } from './payroll-events.mutations.controller';

const adapter = drizzleAdapter<any, PayrollEventDTO, number>({
  db,
  table: eventosFolha,
  idColumn: eventosFolha.id,
  toDto: (row: any) => {
    const e = row?.eventos_folha ?? row;
    return {
      id: e.id,
      description: e.descricao,
      type: e.tipo,
      amount: Number(e.valor),
      payrollId: e.folhaPagamentoId,
    } as PayrollEventDTO;
  },
  columns: {
    id: eventosFolha.id,
    description: eventosFolha.descricao,
    type: eventosFolha.tipo,
    amount: eventosFolha.valor,
    payrollId: eventosFolha.folhaPagamentoId,
  },
  filterMeta: getFilterableMetadata(PayrollEventFilterDTO as any),
});

@Module({
  imports: [
    createCrudResource<any, PayrollEventDTO, number>({
      resourcePath: '/payroll-events',
      dto: PayrollEventDTO,
      filterDto: PayrollEventFilterDTO,
      idField: 'id',
      labelField: 'description',
      maxPageSize: 200,
      byIdsMax: 200,
      adapter,
      guards: [XTenantGuard],
    }),
  ],
  controllers: [PayrollEventsMutationsController],
  providers: [XTenantGuard],
})
export class PayrollEventsModule {}
