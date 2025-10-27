import { ApiPropertyOptional } from '@nestjs/swagger';
import { UiSchema, Filterable } from '@praxis/nest-preset';

export class LeaveFilterDTO {
  @ApiPropertyOptional()
  @UiSchema({ label: 'Tipo', type: 'text', controlType: 'input' })
  @Filterable({ operation: 'LIKE', relation: 'tipo' })
  type?: string;

  @ApiPropertyOptional()
  @UiSchema({ label: 'Funcionário', type: 'number', controlType: 'select', endpoint: '/employees/options/filter' })
  @Filterable({ operation: 'EQUAL', relation: 'funcionarioId' })
  employeeId?: number;

  @ApiPropertyOptional()
  @UiSchema({ label: 'Nome do Funcionário', type: 'text', controlType: 'input' })
  @Filterable({ operation: 'LIKE', relation: 'employee.fullName' })
  employeeFullName?: string;

  @ApiPropertyOptional({ type: Object, description: 'Intervalo de início' })
  @UiSchema({ label: 'Início (intervalo)', type: 'date', controlType: 'date-picker' })
  @Filterable({ operation: 'BETWEEN', relation: 'dataInicio' })
  startDate?: { from?: string; to?: string } | [string, string];

  @ApiPropertyOptional({ type: Object, description: 'Intervalo de fim' })
  @UiSchema({ label: 'Fim (intervalo)', type: 'date', controlType: 'date-picker' })
  @Filterable({ operation: 'BETWEEN', relation: 'dataFim' })
  endDate?: { from?: string; to?: string } | [string, string];
}
