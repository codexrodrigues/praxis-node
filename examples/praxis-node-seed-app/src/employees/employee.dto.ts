import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UiSchema, DefaultSort } from '@praxis/nest-preset';
import { IsEmail, IsNotEmpty, MaxLength, IsDateString } from 'class-validator';

export class EmployeeDTO {
  @ApiProperty()
  @UiSchema({ label: 'ID', type: 'number', controlType: 'input' })
  id!: number;

  @ApiProperty()
  @UiSchema({ label: 'Nome completo', type: 'text', controlType: 'input' })
  @IsNotEmpty()
  @MaxLength(200)
  fullName!: string;

  @ApiProperty()
  @UiSchema({ label: 'Email', type: 'email', controlType: 'input' })
  @IsEmail()
  @MaxLength(200)
  email!: string;

  @ApiProperty({ type: String, format: 'date' })
  @UiSchema({ label: 'Admissão', type: 'date', controlType: 'date-picker' })
  @IsDateString()
  @DefaultSort({ priority: 1, ascending: false })
  hiredAt!: string;

  @ApiProperty()
  @UiSchema({ label: 'Departamento', type: 'number', controlType: 'select', endpoint: '/departments/options/filter' })
  departmentId!: number;

  @ApiProperty()
  @UiSchema({ label: 'Cargo', type: 'number', controlType: 'select', endpoint: '/roles/options/filter' })
  cargoId!: number;

  @ApiPropertyOptional()
  @UiSchema({ label: 'Foto de Perfil', type: 'text', controlType: 'input' })
  @MaxLength(500)
  fotoPerfilUrl?: string;

  @ApiPropertyOptional()
  @UiSchema({ label: 'Estado Civil', type: 'text', controlType: 'input' })
  @MaxLength(50)
  estadoCivil?: string;

  @ApiPropertyOptional()
  @UiSchema({ label: 'País de Nascimento', type: 'text', controlType: 'input' })
  @MaxLength(120)
  paisNascimento?: string;

  @ApiPropertyOptional()
  @UiSchema({ label: 'Cidade de Nascimento', type: 'text', controlType: 'input' })
  @MaxLength(120)
  cidadeNascimento?: string;
}
