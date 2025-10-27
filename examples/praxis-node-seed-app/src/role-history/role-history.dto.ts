import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UiSchema, DefaultSort } from '@praxis/nest-preset';
import { IsDateString, IsNotEmpty } from 'class-validator';

export class RoleHistoryDTO {
  @ApiProperty()
  @UiSchema({ label: 'ID', type: 'number', controlType: 'input' })
  id!: number;

  @ApiProperty()
  @UiSchema({ label: 'Funcionário', type: 'number', controlType: 'select', endpoint: '/employees/options/filter' })
  employeeId!: number;

  @ApiProperty()
  @UiSchema({ label: 'Cargo', type: 'number', controlType: 'select', endpoint: '/roles/options/filter' })
  roleId!: number;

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
  @UiSchema({ label: 'Observações', type: 'text', controlType: 'input' })
  notes?: string | null;
}

