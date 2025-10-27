import { ApiPropertyOptional } from '@nestjs/swagger';
import { UiSchema, Filterable } from '@praxis/nest-preset';

export class RoleHistoryFilterDTO {
  @ApiPropertyOptional()
  @UiSchema({ label: 'Funcionário', type: 'number', controlType: 'select', endpoint: '/employees/options/filter' })
  @Filterable({ operation: 'EQUAL', relation: 'funcionarioId' })
  employeeId?: number;

  @ApiPropertyOptional()
  @UiSchema({ label: 'Cargo', type: 'number', controlType: 'select', endpoint: '/roles/options/filter' })
  @Filterable({ operation: 'EQUAL', relation: 'cargoId' })
  roleId?: number;

  @ApiPropertyOptional({ description: 'Nome do Cargo' })
  @UiSchema({ label: 'Nome do Cargo', type: 'text', controlType: 'input' })
  @Filterable({ operation: 'LIKE', relation: 'role.name' })
  roleName?: string;

  @ApiPropertyOptional({ description: 'Intervalo de início (from/to)' })
  @UiSchema({ label: 'Início (intervalo)', type: 'date', controlType: 'date-picker' })
  @Filterable({ operation: 'BETWEEN', relation: 'dataInicio' })
  startDate?: { from?: string; to?: string } | [string, string];

  @ApiPropertyOptional({ description: 'Intervalo de fim (from/to)' })
  @UiSchema({ label: 'Fim (intervalo)', type: 'date', controlType: 'date-picker' })
  @Filterable({ operation: 'BETWEEN', relation: 'dataFim' })
  endDate?: { from?: string; to?: string } | [string, string];
}

