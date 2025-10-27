import { ApiPropertyOptional } from '@nestjs/swagger';
import { UiSchema, Filterable } from '@praxis/nest-preset';

export class DependentFilterDTO {
  @ApiPropertyOptional()
  @UiSchema({ label: 'Nome', type: 'text', controlType: 'input' })
  @Filterable({ operation: 'LIKE', relation: 'nomeCompleto' })
  fullName?: string;

  @ApiPropertyOptional()
  @UiSchema({ label: 'Parentesco', type: 'text', controlType: 'input' })
  @Filterable({ operation: 'LIKE', relation: 'parentesco' })
  relationship?: string;

  @ApiPropertyOptional()
  @UiSchema({ label: 'Funcionário', type: 'number', controlType: 'select', endpoint: '/employees/options/filter' })
  @Filterable({ operation: 'EQUAL', relation: 'funcionarioId' })
  employeeId?: number;
}

