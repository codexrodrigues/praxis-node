import { ApiPropertyOptional } from '@nestjs/swagger';
import { UiSchema, Filterable } from '@praxis/nest-preset';

export class PayrollEventFilterDTO {
  @ApiPropertyOptional()
  @UiSchema({ label: 'Descrição', type: 'text', controlType: 'input' })
  @Filterable({ operation: 'LIKE', relation: 'descricao' })
  description?: string;

  @ApiPropertyOptional()
  @UiSchema({ label: 'Tipo', type: 'text', controlType: 'select' })
  @Filterable({ operation: 'EQUAL', relation: 'tipo' })
  type?: string;

  @ApiPropertyOptional()
  @UiSchema({ label: 'Folha', type: 'number', controlType: 'select', endpoint: '/payroll/options/filter' })
  @Filterable({ operation: 'EQUAL', relation: 'folhaPagamentoId' })
  payrollId?: number;
}

