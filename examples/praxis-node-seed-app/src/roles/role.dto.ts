import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UiSchema, DefaultSort } from '@praxis/nest-preset';
import { IsNotEmpty, MaxLength } from 'class-validator';

export class RoleDTO {
  @ApiProperty()
  @UiSchema({ label: 'ID', type: 'number', controlType: 'input' })
  id!: number;

  @ApiProperty()
  @UiSchema({ label: 'Nome', type: 'text', controlType: 'input' })
  @IsNotEmpty()
  @MaxLength(200)
  name!: string;

  @ApiProperty()
  @UiSchema({ label: 'Nível', type: 'text', controlType: 'input' })
  @IsNotEmpty()
  @MaxLength(50)
  level!: string;

  @ApiPropertyOptional()
  @UiSchema({ label: 'Descrição', type: 'text', controlType: 'textarea' })
  @MaxLength(1000)
  description?: string;

  @ApiPropertyOptional()
  @UiSchema({ label: 'Salário Mínimo', type: 'number', controlType: 'numeric-text-box' })
  salaryMin?: number | null;

  @ApiPropertyOptional()
  @UiSchema({ label: 'Salário Máximo', type: 'number', controlType: 'numeric-text-box' })
  salaryMax?: number | null;

  @ApiProperty()
  @UiSchema({ label: 'Ordenação', type: 'text', controlType: 'input' })
  @DefaultSort({ priority: 1, ascending: true })
  orderHint?: string;
}

