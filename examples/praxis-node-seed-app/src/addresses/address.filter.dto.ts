import { ApiPropertyOptional } from '@nestjs/swagger';
import { UiSchema, Filterable } from '@praxis/nest-preset';

export class AddressFilterDTO {
  @ApiPropertyOptional()
  @UiSchema({ label: 'Cidade', type: 'text', controlType: 'input' })
  @Filterable({ operation: 'LIKE', relation: 'cidade' })
  city?: string;

  @ApiPropertyOptional()
  @UiSchema({ label: 'UF', type: 'text', controlType: 'input' })
  @Filterable({ operation: 'EQUAL', relation: 'estado' })
  state?: string;

  @ApiPropertyOptional()
  @UiSchema({ label: 'Funcionário', type: 'number', controlType: 'select', endpoint: '/employees/options/filter' })
  @Filterable({ operation: 'EQUAL', relation: 'funcionarioId' })
  employeeId?: number;
}

