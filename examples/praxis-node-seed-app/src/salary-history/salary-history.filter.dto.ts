import { ApiPropertyOptional } from '@nestjs/swagger';
import { UiSchema, Filterable } from '@praxis/nest-preset';

export class SalaryHistoryFilterDTO {
  @ApiPropertyOptional()
  @UiSchema({ label: 'Funcionário', type: 'number', controlType: 'select', endpoint: '/employees/options/filter' })
  @Filterable({ operation: 'EQUAL', relation: 'funcionarioId' })
  employeeId?: number;

  @ApiPropertyOptional({ description: 'Intervalo de início (from/to)' })
  @UiSchema({ label: 'Início (intervalo)', type: 'date', controlType: 'date-picker' })
  @Filterable({ operation: 'BETWEEN', relation: 'dataInicio' })
  startDate?: { from?: string; to?: string } | [string, string];

  @ApiPropertyOptional({ description: 'Intervalo de fim (from/to)' })
  @UiSchema({ label: 'Fim (intervalo)', type: 'date', controlType: 'date-picker' })
  @Filterable({ operation: 'BETWEEN', relation: 'dataFim' })
  endDate?: { from?: string; to?: string } | [string, string];

  @ApiPropertyOptional({ description: 'Intervalo de salário (min/max)' })
  @UiSchema({ label: 'Salário (intervalo)', type: 'number', controlType: 'numeric-text-box' })
  @Filterable({ operation: 'BETWEEN', relation: 'salario' })
  salary?: { min?: number; max?: number } | [number, number];
}

