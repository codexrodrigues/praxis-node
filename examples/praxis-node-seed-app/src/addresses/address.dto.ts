import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UiSchema, DefaultSort } from '@praxis/nest-preset';
import { IsNotEmpty, MaxLength } from 'class-validator';

export class AddressDTO {
  @ApiProperty()
  @UiSchema({ label: 'ID', type: 'number', controlType: 'input' })
  id!: number;

  @ApiProperty()
  @UiSchema({ label: 'Logradouro', type: 'text', controlType: 'input' })
  @IsNotEmpty()
  @MaxLength(200)
  street!: string;

  @ApiProperty()
  @UiSchema({ label: 'Número', type: 'text', controlType: 'input' })
  @IsNotEmpty()
  @MaxLength(50)
  number!: string;

  @ApiPropertyOptional()
  @UiSchema({ label: 'Complemento', type: 'text', controlType: 'input' })
  @MaxLength(200)
  complement?: string;

  @ApiProperty()
  @UiSchema({ label: 'Bairro', type: 'text', controlType: 'input' })
  @IsNotEmpty()
  @MaxLength(160)
  district!: string;

  @ApiProperty()
  @UiSchema({ label: 'Cidade', type: 'text', controlType: 'input' })
  @IsNotEmpty()
  @MaxLength(160)
  city!: string;

  @ApiProperty()
  @UiSchema({ label: 'UF', type: 'text', controlType: 'input' })
  @IsNotEmpty()
  @MaxLength(2)
  state!: string;

  @ApiProperty()
  @UiSchema({ label: 'CEP', type: 'text', controlType: 'input' })
  @IsNotEmpty()
  @MaxLength(20)
  zip!: string;

  @ApiProperty()
  @UiSchema({ label: 'Funcionário', type: 'number', controlType: 'select', endpoint: '/employees/options/filter' })
  employeeId!: number;
}

