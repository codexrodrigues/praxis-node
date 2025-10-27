import { ApiProperty } from '@nestjs/swagger';
import { UiSchema, DefaultSort } from '@praxis/nest-preset';
import { IsNotEmpty, MaxLength } from 'class-validator';

export class DepartmentDTO {
  @ApiProperty()
  @UiSchema({ label: 'ID', type: 'number', controlType: 'input' })
  id!: number;

  @ApiProperty()
  @UiSchema({ label: 'Nome', type: 'text', controlType: 'input' })
  @IsNotEmpty()
  @MaxLength(200)
  name!: string;

  @ApiProperty()
  @UiSchema({ label: 'Código', type: 'text', controlType: 'input' })
  @IsNotEmpty()
  @MaxLength(50)
  code!: string;

  @ApiProperty({ required: false })
  @UiSchema({ label: 'Responsável (funcionário)', type: 'number', controlType: 'select', endpoint: '/employees/options/filter' })
  headId?: number | null;

  @ApiProperty()
  @UiSchema({ label: 'Ordenação', type: 'text', controlType: 'input' })
  @DefaultSort({ priority: 1, ascending: true })
  orderHint?: string;
}
