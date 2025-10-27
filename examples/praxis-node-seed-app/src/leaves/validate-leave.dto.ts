import { ApiPropertyOptional } from '@nestjs/swagger';
import { UiSchema } from '@praxis/nest-preset';
import { IsDateString, IsIn, IsNumber, IsOptional, IsPositive, IsString } from 'class-validator';
import type { LeaveType } from './schedule-leave.dto';

export class ValidateLeaveDTO {
  @ApiPropertyOptional()
  @UiSchema({ label: 'Funcionário', type: 'number', controlType: 'select', endpoint: '/employees/options/filter' })
  @IsOptional()
  @IsNumber()
  @IsPositive()
  employeeId?: number;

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

  @ApiPropertyOptional({ type: String, format: 'date' })
  @UiSchema({ label: 'Início', type: 'date', controlType: 'date-picker' })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({ type: String, format: 'date' })
  @UiSchema({ label: 'Fim', type: 'date', controlType: 'date-picker' })
  @IsOptional()
  @IsDateString()
  endDate?: string;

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

