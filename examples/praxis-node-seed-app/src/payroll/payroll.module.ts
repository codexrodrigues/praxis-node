import { Module } from '@nestjs/common';
import { createCrudResource, drizzleAdapter } from '@praxis/nest-starter';
import { db } from '../db/client';
import { folhasPagamento } from '../db/schema';
import { PayrollDTO } from './payroll.dto';
import { PayrollFilterDTO } from './payroll.filter.dto';
import { getFilterableMetadata } from '@praxis/nest-preset';
import { XTenantGuard } from '../security/x-tenant.guard';

const adapter = drizzleAdapter<any, PayrollDTO, number>({
  db,
  table: folhasPagamento,
  idColumn: folhasPagamento.id,
  toDto: (row: any) => {
    const f = row?.folhas_pagamento ?? row;
    return {
      id: f.id,
      year: f.ano,
      month: f.mes,
      gross: Number(f.salarioBruto),
      discounts: Number(f.totalDescontos),
      net: Number(f.salarioLiquido),
      paidAt: f.dataPagamento,
      employeeId: f.funcionarioId,
    } as PayrollDTO;
  },
  columns: {
    id: folhasPagamento.id,
    year: folhasPagamento.ano,
    month: folhasPagamento.mes,
    gross: folhasPagamento.salarioBruto,
    discounts: folhasPagamento.totalDescontos,
    net: folhasPagamento.salarioLiquido,
    paidAt: folhasPagamento.dataPagamento,
    employeeId: folhasPagamento.funcionarioId,
  },
  filterMeta: getFilterableMetadata(PayrollFilterDTO as any),
});

@Module({
  imports: [
    createCrudResource<any, PayrollDTO, number>({
      resourcePath: '/payroll',
      dto: PayrollDTO,
      filterDto: PayrollFilterDTO,
      idField: 'id',
      labelField: 'id',
      maxPageSize: 200,
      byIdsMax: 200,
      adapter,
      guards: [XTenantGuard],
    }),
  ],
  providers: [XTenantGuard],
})
export class PayrollModule {}

