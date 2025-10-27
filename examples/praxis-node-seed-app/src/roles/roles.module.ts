import { Module } from '@nestjs/common';
import { createCrudResource, drizzleAdapter } from '@praxis/nest-starter';
import { db } from '../db/client';
import { cargos } from '../db/schema';
import { RoleDTO } from './role.dto';
import { RoleFilterDTO } from './role.filter.dto';
import { getFilterableMetadata } from '@praxis/nest-preset';
import { XTenantGuard } from '../security/x-tenant.guard';

const adapter = drizzleAdapter<any, RoleDTO, number>({
  db,
  table: cargos,
  idColumn: cargos.id,
  toDto: (row: any) => {
    const c = row?.cargos ?? row;
    return {
      id: c.id,
      name: c.nome,
      level: c.nivel,
      description: c.descricao ?? undefined,
      salaryMin: c.salarioMinimo != null ? Number(c.salarioMinimo) : null,
      salaryMax: c.salarioMaximo != null ? Number(c.salarioMaximo) : null,
    } as RoleDTO;
  },
  columns: {
    id: cargos.id,
    name: cargos.nome,
    level: cargos.nivel,
    description: cargos.descricao,
    salaryMin: cargos.salarioMinimo,
    salaryMax: cargos.salarioMaximo,
  },
  filterMeta: getFilterableMetadata(RoleFilterDTO as any),
});

@Module({
  imports: [
    createCrudResource<any, RoleDTO, number>({
      resourcePath: '/roles',
      dto: RoleDTO,
      filterDto: RoleFilterDTO,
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
export class RolesModule {}

