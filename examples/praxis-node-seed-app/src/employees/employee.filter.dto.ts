import { ApiPropertyOptional } from '@nestjs/swagger';
import { UiSchema, Filterable } from '@praxis/nest-preset';

export class EmployeeFilterDTO {
  @ApiPropertyOptional()
  @UiSchema({ label: 'Nome', type: 'text', controlType: 'input' })
  @Filterable({ operation: 'LIKE' })
  fullName?: string;

  @ApiPropertyOptional()
  @UiSchema({ label: 'Email', type: 'text', controlType: 'input' })
  @Filterable({ operation: 'LIKE' })
  email?: string;

  @ApiPropertyOptional()
  @UiSchema({ label: 'Departamento', type: 'number', controlType: 'select' })
  @Filterable({ operation: 'EQUAL', relation: 'departmentId' })
  departmentId?: number;

  @ApiPropertyOptional()
  @UiSchema({ label: 'Nome do Departamento', type: 'text', controlType: 'input' })
  @Filterable({ operation: 'LIKE', relation: 'department.name' })
  departmentName?: string;

  @ApiPropertyOptional()
  @UiSchema({ label: 'Estado Civil', type: 'text', controlType: 'input' })
  @Filterable({ operation: 'EQUAL' })
  estadoCivil?: string;

  @ApiPropertyOptional()
  @UiSchema({ label: 'País de Nascimento', type: 'text', controlType: 'input' })
  @Filterable({ operation: 'LIKE' })
  paisNascimento?: string;

  @ApiPropertyOptional()
  @UiSchema({ label: 'Cidade de Nascimento', type: 'text', controlType: 'input' })
  @Filterable({ operation: 'LIKE' })
  cidadeNascimento?: string;
}
