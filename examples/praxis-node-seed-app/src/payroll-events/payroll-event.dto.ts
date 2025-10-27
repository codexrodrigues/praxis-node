import { ApiProperty } from '@nestjs/swagger';
import { UiSchema, DefaultSort } from '@praxis/nest-preset';
import { IsNotEmpty, MaxLength } from 'class-validator';

export class PayrollEventDTO {
  @ApiProperty()
  @UiSchema({ label: 'ID', type: 'number', controlType: 'input' })
  id!: number;

  @ApiProperty()
  @UiSchema({ label: 'Descrição', type: 'text', controlType: 'input' })
  @IsNotEmpty()
  @MaxLength(200)
  description!: string;

  @ApiProperty()
  @UiSchema({ label: 'Tipo', type: 'text', controlType: 'select', options: [
    { label: 'Adicional', value: 'ADICIONAL' },
    { label: 'Desconto', value: 'DESCONTO' },
  ] })
  @IsNotEmpty()
  type!: string; // ADICIONAL | DESCONTO

  @ApiProperty()
  @UiSchema({ label: 'Valor', type: 'number', controlType: 'numeric-text-box' })
  amount!: number;

  @ApiProperty()
  @UiSchema({ label: 'Folha', type: 'number', controlType: 'select', endpoint: '/payroll/options/filter' })
  payrollId!: number;
}
