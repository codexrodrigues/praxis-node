import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UiSchema, DefaultSort } from '@praxis/nest-preset';
import { IsDateString, IsNotEmpty } from 'class-validator';

export class SalaryHistoryDTO {
  @ApiProperty()
  @UiSchema({ label: 'ID', type: 'number', controlType: 'input' })
  id!: number;

  @ApiProperty()
  @UiSchema({ label: 'Funcionário', type: 'number', controlType: 'select', endpoint: '/employees/options/filter' })
  employeeId!: number;

  @ApiProperty()
  @UiSchema({ label: 'Salário', type: 'number', controlType: 'numeric-text-box' })
  @IsNotEmpty()
  salary!: number;

  @ApiProperty({ type: String, format: 'date' })
  @UiSchema({ label: 'Início', type: 'date', controlType: 'date-picker' })
  @IsDateString()
  @DefaultSort({ priority: 1, ascending: false })
  startDate!: string;

  @ApiPropertyOptional({ type: String, format: 'date' })
  @UiSchema({ label: 'Fim', type: 'date', controlType: 'date-picker' })
  @IsDateString()
  endDate?: string | null;

  @ApiPropertyOptional()
  @UiSchema({ label: 'Motivo', type: 'text', controlType: 'input' })
  reason?: string | null;
}

