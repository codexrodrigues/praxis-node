import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UiSchema } from '@praxis/nest-preset';
import { IsDateString, IsIn, IsNotEmpty, IsNumber, IsOptional, IsPositive, IsString } from 'class-validator';

export type LeaveType = 'FERIAS' | 'LICENCA' | 'AFASTAMENTO';

export class ScheduleLeaveDTO {
  @ApiProperty()
  @UiSchema({ label: 'Funcionário', type: 'number', controlType: 'select', endpoint: '/employees/options/filter' })
  @IsNumber()
  @IsPositive()
  employeeId!: number;

  @ApiPropertyOptional({ enum: ['FERIAS', 'LICENCA', 'AFASTAMENTO'] })
  @UiSchema({
    label: 'Tipo',
    type: 'text',
    controlType: 'select',
    options: [
      { label: 'Férias', value: 'FERIAS' },
      { label: 'Licença', value: 'LICENCA' },
      { label: 'Afastamento', value: 'AFASTAMENTO' },
    ],
  })
  @IsOptional()
  @IsIn(['FERIAS', 'LICENCA', 'AFASTAMENTO'])
  type?: LeaveType;

  @ApiProperty({ type: String, format: 'date' })
  @UiSchema({ label: 'Início', type: 'date', controlType: 'date-picker' })
  @IsDateString()
  @IsNotEmpty()
  startDate!: string; // YYYY-MM-DD

  @ApiPropertyOptional({ type: String, format: 'date' })
  @UiSchema({ label: 'Fim', type: 'date', controlType: 'date-picker' })
  @IsOptional()
  @IsDateString()
  endDate?: string; // YYYY-MM-DD

  @ApiPropertyOptional({ minimum: 1 })
  @UiSchema({ label: 'Duração (dias corridos)', type: 'number', controlType: 'numeric-text-box' })
  @IsOptional()
  @IsNumber()
  @IsPositive()
  durationDays?: number;

  @ApiPropertyOptional()
  @UiSchema({ label: 'Observações', type: 'text', controlType: 'input' })
  @IsOptional()
  @IsString()
  notes?: string;
}

