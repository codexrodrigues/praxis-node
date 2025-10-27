import { BadRequestException, Body, Controller, NotFoundException, Param, Patch, UseGuards } from '@nestjs/common';
import { db } from '../db/client';
import { cargos, funcionarios } from '../db/schema';
import { eq } from 'drizzle-orm';
import { XTenantGuard } from '../security/x-tenant.guard';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNumber, IsOptional, IsPositive, IsString } from 'class-validator';
import { EmployeeDTO } from './employee.dto';

class UpdateSalaryDTO {
  @ApiProperty({ minimum: 0 })
  @IsNumber()
  @IsPositive()
  salary!: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  reason?: string;
}

class UpdateRoleDTO {
  @ApiProperty()
  @IsNumber()
  @IsPositive()
  roleId!: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}

@Controller('employees')
export class EmployeesMutationsController {
  private parseId(idRaw: string): number {
    const id = Number(idRaw);
    if (!Number.isFinite(id) || id <= 0) throw new BadRequestException('Invalid id');
    return id;
  }

  private toEmployeeDto(row: any): EmployeeDTO {
    const e = row?.funcionarios ?? row;
    return {
      id: e.id,
      fullName: e.nomeCompleto,
      email: e.email,
      hiredAt: e.dataAdmissao,
      cargoId: e.cargoId,
      departmentId: e.departamentoId,
      fotoPerfilUrl: e.fotoPerfilUrl ?? undefined,
      estadoCivil: e.estadoCivil ?? undefined,
      paisNascimento: e.paisNascimento ?? undefined,
      cidadeNascimento: e.cidadeNascimento ?? undefined,
    } as EmployeeDTO;
  }

  @Patch(':id/salary')
  @UseGuards(XTenantGuard)
  async updateSalary(@Param('id') idRaw: string, @Body() body: UpdateSalaryDTO): Promise<EmployeeDTO> {
    const id = this.parseId(idRaw);
    if (body == null || typeof body !== 'object') throw new BadRequestException('Body required');
    const { salary } = body as UpdateSalaryDTO;
    if (!Number.isFinite(salary) || salary <= 0) throw new BadRequestException('salary must be > 0');

    const updated = await db.update(funcionarios).set({ salario: salary as any }).where(eq(funcionarios.id, id)).returning({ id: funcionarios.id });
    if (!updated?.length) throw new NotFoundException('employee not found');

    const rows = await db
      .select({
        id: funcionarios.id,
        nomeCompleto: funcionarios.nomeCompleto,
        email: funcionarios.email,
        dataAdmissao: funcionarios.dataAdmissao,
        cargoId: funcionarios.cargoId,
        departamentoId: funcionarios.departamentoId,
        fotoPerfilUrl: funcionarios.fotoPerfilUrl,
        estadoCivil: funcionarios.estadoCivil,
        paisNascimento: funcionarios.paisNascimento,
        cidadeNascimento: funcionarios.cidadeNascimento,
      })
      .from(funcionarios)
      .where(eq(funcionarios.id, id))
      .limit(1);
    if (!rows?.length) throw new NotFoundException('employee not found');
    return this.toEmployeeDto(rows[0]);
  }

  @Patch(':id/role')
  @UseGuards(XTenantGuard)
  async updateRole(@Param('id') idRaw: string, @Body() body: UpdateRoleDTO): Promise<EmployeeDTO> {
    const id = this.parseId(idRaw);
    if (body == null || typeof body !== 'object') throw new BadRequestException('Body required');
    const { roleId } = body as UpdateRoleDTO;
    const rid = Number(roleId);
    if (!Number.isFinite(rid) || rid <= 0) throw new BadRequestException('roleId must be > 0');

    const role = await db.select({ id: cargos.id }).from(cargos).where(eq(cargos.id, rid)).limit(1);
    if (!role?.length) throw new BadRequestException('roleId does not exist');

    const updated = await db.update(funcionarios).set({ cargoId: rid as any }).where(eq(funcionarios.id, id)).returning({ id: funcionarios.id });
    if (!updated?.length) throw new NotFoundException('employee not found');

    const rows = await db
      .select({
        id: funcionarios.id,
        nomeCompleto: funcionarios.nomeCompleto,
        email: funcionarios.email,
        dataAdmissao: funcionarios.dataAdmissao,
        cargoId: funcionarios.cargoId,
        departamentoId: funcionarios.departamentoId,
        fotoPerfilUrl: funcionarios.fotoPerfilUrl,
        estadoCivil: funcionarios.estadoCivil,
        paisNascimento: funcionarios.paisNascimento,
        cidadeNascimento: funcionarios.cidadeNascimento,
      })
      .from(funcionarios)
      .where(eq(funcionarios.id, id))
      .limit(1);
    if (!rows?.length) throw new NotFoundException('employee not found');
    return this.toEmployeeDto(rows[0]);
  }
}

