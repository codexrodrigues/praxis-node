import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UiSchema, DefaultSort } from '@praxis/nest-preset';
import { IsNotEmpty, MaxLength, IsDateString } from 'class-validator';

export class LeaveDTO {
  @ApiProperty()
  @UiSchema({ label: 'ID', type: 'number', controlType: 'input' })
  id!: number;

  @ApiProperty()
  @UiSchema({ label: 'Tipo', type: 'text', controlType: 'input' })
  @IsNotEmpty()
  @MaxLength(100)
  type!: string;

  @ApiProperty({ type: String, format: 'date' })
  @UiSchema({ label: 'Início', type: 'date', controlType: 'date-picker' })
  @IsDateString()
  @DefaultSort({ priority: 1, ascending: false })
  startDate!: string;

  @ApiProperty({ type: String, format: 'date' })
  @UiSchema({ label: 'Fim', type: 'date', controlType: 'date-picker' })
  @IsDateString()
  endDate!: string;

  @ApiPropertyOptional()
  @UiSchema({ label: 'Observações', type: 'text', controlType: 'input' })
  @MaxLength(500)
  notes?: string;

  @ApiProperty()
  @UiSchema({ label: 'Funcionário', type: 'number', controlType: 'select', endpoint: '/employees/options/filter' })
  employeeId!: number;
}

