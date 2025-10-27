import { ApiPropertyOptional } from '@nestjs/swagger';
import { UiSchema, Filterable } from '@praxis/nest-preset';

export class RoleFilterDTO {
  @ApiPropertyOptional()
  @UiSchema({ label: 'Nome', type: 'text', controlType: 'input' })
  @Filterable({ operation: 'LIKE', relation: 'name' })
  name?: string;

  @ApiPropertyOptional()
  @UiSchema({ label: 'Nível', type: 'text', controlType: 'input' })
  @Filterable({ operation: 'LIKE', relation: 'level' })
  level?: string;

  @ApiPropertyOptional()
  @UiSchema({ label: 'Descrição', type: 'text', controlType: 'input' })
  @Filterable({ operation: 'LIKE', relation: 'description' })
  description?: string;
}

