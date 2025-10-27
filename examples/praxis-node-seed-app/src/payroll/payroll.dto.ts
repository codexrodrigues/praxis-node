import { ApiProperty } from '@nestjs/swagger';
import { UiSchema, DefaultSort } from '@praxis/nest-preset';
import { IsNotEmpty, IsDateString } from 'class-validator';

export class PayrollDTO {
  @ApiProperty()
  @UiSchema({ label: 'ID', type: 'number', controlType: 'input' })
  id!: number;

  @ApiProperty()
  @UiSchema({ label: 'Ano', type: 'number', controlType: 'numeric-text-box' })
  @IsNotEmpty()
  year!: number;

  @ApiProperty()
  @UiSchema({ label: 'Mês', type: 'number', controlType: 'numeric-text-box' })
  @IsNotEmpty()
  month!: number;

  @ApiProperty()
  @UiSchema({ label: 'Salário Bruto', type: 'number', controlType: 'numeric-text-box' })
  gross!: number;

  @ApiProperty()
  @UiSchema({ label: 'Descontos', type: 'number', controlType: 'numeric-text-box' })
  discounts!: number;

  @ApiProperty()
  @UiSchema({ label: 'Salário Líquido', type: 'number', controlType: 'numeric-text-box' })
  net!: number;

  @ApiProperty({ type: String, format: 'date' })
  @UiSchema({ label: 'Pagamento', type: 'date', controlType: 'date-picker' })
  @IsDateString()
  @DefaultSort({ priority: 1, ascending: false })
  paidAt!: string;

  @ApiProperty()
  @UiSchema({ label: 'Funcionário', type: 'number', controlType: 'select', endpoint: '/employees/options/filter' })
  employeeId!: number;
}

