import { ApiPropertyOptional } from '@nestjs/swagger';
import { UiSchema, Filterable } from '@praxis/nest-preset';

export class PayrollFilterDTO {
  @ApiPropertyOptional()
  @UiSchema({ label: 'Ano', type: 'number', controlType: 'numeric-text-box' })
  @Filterable({ operation: 'EQUAL', relation: 'ano' })
  year?: number;

  @ApiPropertyOptional()
  @UiSchema({ label: 'Mês', type: 'number', controlType: 'numeric-text-box' })
  @Filterable({ operation: 'EQUAL', relation: 'mes' })
  month?: number;

  @ApiPropertyOptional()
  @UiSchema({ label: 'Funcionário', type: 'number', controlType: 'select', endpoint: '/employees/options/filter' })
  @Filterable({ operation: 'EQUAL', relation: 'funcionarioId' })
  employeeId?: number;
}

