import { ApiProperty } from '@nestjs/swagger';
import { UiSchema, DefaultSort } from '@praxis/nest-preset';
import { IsNotEmpty, MaxLength, IsDateString } from 'class-validator';

export class DependentDTO {
  @ApiProperty()
  @UiSchema({ label: 'ID', type: 'number', controlType: 'input' })
  id!: number;

  @ApiProperty()
  @UiSchema({ label: 'Nome completo', type: 'text', controlType: 'input' })
  @IsNotEmpty()
  @MaxLength(200)
  fullName!: string;

  @ApiProperty()
  @UiSchema({ label: 'Parentesco', type: 'text', controlType: 'input' })
  @IsNotEmpty()
  @MaxLength(100)
  relationship!: string;

  @ApiProperty({ type: String, format: 'date' })
  @UiSchema({ label: 'Nascimento', type: 'date', controlType: 'date-picker' })
  @IsDateString()
  @DefaultSort({ priority: 1, ascending: true })
  bornAt!: string;

  @ApiProperty()
  @UiSchema({ label: 'Funcionário', type: 'number', controlType: 'select', endpoint: '/employees/options/filter' })
  employeeId!: number;
}

