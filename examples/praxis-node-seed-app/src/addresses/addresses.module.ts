import { Module } from '@nestjs/common';
import { createCrudResource, drizzleAdapter } from '@praxis/nest-starter';
import { db } from '../db/client';
import { enderecos } from '../db/schema';
import { AddressDTO } from './address.dto';
import { AddressFilterDTO } from './address.filter.dto';
import { getFilterableMetadata } from '@praxis/nest-preset';
import { XTenantGuard } from '../security/x-tenant.guard';

const adapter = drizzleAdapter<any, AddressDTO, number>({
  db,
  table: enderecos,
  idColumn: enderecos.id,
  toDto: (row: any) => {
    const a = row?.enderecos ?? row;
    return {
      id: a.id,
      street: a.logradouro,
      number: a.numero,
      complement: a.complemento ?? undefined,
      district: a.bairro,
      city: a.cidade,
      state: a.estado,
      zip: a.cep,
      employeeId: a.funcionarioId,
    } as AddressDTO;
  },
  columns: {
    id: enderecos.id,
    street: enderecos.logradouro,
    number: enderecos.numero,
    complement: enderecos.complemento,
    district: enderecos.bairro,
    city: enderecos.cidade,
    state: enderecos.estado,
    zip: enderecos.cep,
    employeeId: enderecos.funcionarioId,
  },
  filterMeta: getFilterableMetadata(AddressFilterDTO as any),
});

@Module({
  imports: [
    createCrudResource<any, AddressDTO, number>({
      resourcePath: '/addresses',
      dto: AddressDTO,
      filterDto: AddressFilterDTO,
      idField: 'id',
      labelField: 'street',
      maxPageSize: 200,
      byIdsMax: 200,
      adapter,
      guards: [XTenantGuard],
    }),
  ],
  providers: [XTenantGuard],
})
export class AddressesModule {}

