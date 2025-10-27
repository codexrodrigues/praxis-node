import { Module } from '@nestjs/common';
import { createCrudResource, drizzleAdapter } from '@praxis/nest-starter';
import { db } from '../db/client';
import { funcionarios, departamentos } from '../db/schema';
import { eq } from 'drizzle-orm';
import { EmployeeDTO } from './employee.dto';
import { EmployeeFilterDTO } from './employee.filter.dto';
import { getFilterableMetadata } from '@praxis/nest-preset';
import { XTenantGuard } from '../security/x-tenant.guard';
import { EmployeesMutationsController } from './employees.mutations.controller';

const adapter = drizzleAdapter<any, EmployeeDTO, number>({
  db,
  table: funcionarios,
  idColumn: funcionarios.id,
  // When using joins, Drizzle returns nested shape { employees: {...}, departments: {...} }
  toDto: (row: any) => {
    const e = row?.funcionarios ?? row;
    return {
      id: e.id,
      fullName: e.nomeCompleto,
      email: e.email,
      hiredAt: e.dataAdmissao,
      cargoId: e.cargoId,
      departmentId: e.departamentoId,
      fotoPerfilUrl: e.fotoPerfilUrl,
      estadoCivil: e.estadoCivil,
      paisNascimento: e.paisNascimento,
      cidadeNascimento: e.cidadeNascimento,
    };
  },
  relationHints: {
    department: { table: departamentos, on: eq(funcionarios.departamentoId, departamentos.id) },
  },
  columns: {
    id: funcionarios.id,
    fullName: funcionarios.nomeCompleto,
    email: funcionarios.email,
    hiredAt: funcionarios.dataAdmissao,
    cargoId: funcionarios.cargoId,
    departmentId: funcionarios.departamentoId,
    fotoPerfilUrl: funcionarios.fotoPerfilUrl,
    estadoCivil: funcionarios.estadoCivil,
    paisNascimento: funcionarios.paisNascimento,
    cidadeNascimento: funcionarios.cidadeNascimento,
    'department.name': departamentos.nome,
  },
  filterMeta: getFilterableMetadata(EmployeeFilterDTO as any),
});

@Module({
  imports: [
    createCrudResource<any, EmployeeDTO, number>({
      resourcePath: '/employees',
      dto: EmployeeDTO,
      filterDto: EmployeeFilterDTO,
      idField: 'id',
      labelField: 'fullName',
      maxPageSize: 200,
      byIdsMax: 200,
      adapter,
      guards: [XTenantGuard],
    }),
  ],
  controllers: [EmployeesMutationsController],
  providers: [XTenantGuard],
})
export class EmployeesModule {}
