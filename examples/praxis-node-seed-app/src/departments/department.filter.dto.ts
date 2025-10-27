import { ApiPropertyOptional } from '@nestjs/swagger';
import { UiSchema, Filterable } from '@praxis/nest-preset';

export class DepartmentFilterDTO {
  @ApiPropertyOptional()
  @UiSchema({ label: 'Nome', type: 'text', controlType: 'input' })
  @Filterable({ operation: 'LIKE' })
  name?: string;

  @ApiPropertyOptional()
  @UiSchema({ label: 'Código', type: 'text', controlType: 'input' })
  @Filterable({ operation: 'LIKE' })
  code?: string;
}

