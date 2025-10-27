import { BadRequestException, Body, Controller, Delete, HttpCode, HttpStatus, NotFoundException, Param, Patch, Post, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsNotEmpty, IsNumber, IsOptional, IsPositive, IsString } from 'class-validator';
import { db } from '../db/client';
import { eventosFolha, folhasPagamento } from '../db/schema';
import { eq } from 'drizzle-orm';
import { XTenantGuard } from '../security/x-tenant.guard';
import { PayrollEventDTO } from './payroll-event.dto';

class CreatePayrollEventDTO {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  description!: string;

  @ApiProperty({ enum: ['ADICIONAL', 'DESCONTO'] })
  @IsIn(['ADICIONAL', 'DESCONTO'])
  type!: 'ADICIONAL' | 'DESCONTO';

  @ApiProperty({ minimum: 0 })
  @IsNumber()
  @IsPositive()
  amount!: number;

  @ApiProperty()
  @IsNumber()
  @IsPositive()
  payrollId!: number;
}

class UpdatePayrollEventDTO {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  description?: string;

  @ApiPropertyOptional({ enum: ['ADICIONAL', 'DESCONTO'] })
  @IsOptional()
  @IsIn(['ADICIONAL', 'DESCONTO'])
  type?: 'ADICIONAL' | 'DESCONTO';

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @IsNumber()
  @IsPositive()
  amount?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @IsPositive()
  payrollId?: number;
}

@Controller('payroll-events')
export class PayrollEventsMutationsController {
  private toDto(row: any): PayrollEventDTO {
    const e = row?.eventos_folha ?? row;
    return {
      id: e.id,
      description: e.descricao,
      type: e.tipo,
      amount: Number(e.valor),
      payrollId: e.folhaPagamentoId,
    } as PayrollEventDTO;
  }

  @Post()
  @UseGuards(XTenantGuard)
  async create(@Body() body: CreatePayrollEventDTO, @Res({ passthrough: true }) res: Response): Promise<PayrollEventDTO> {
    if (!body) throw new BadRequestException('Body required');
    // Validate payroll exists
    const fp = await db.select({ id: folhasPagamento.id }).from(folhasPagamento).where(eq(folhasPagamento.id, body.payrollId)).limit(1);
    if (!fp?.length) throw new BadRequestException('payrollId does not exist');

    const [inserted] = await db
      .insert(eventosFolha)
      .values({ descricao: body.description, tipo: body.type, valor: body.amount as any, folhaPagamentoId: body.payrollId })
      .returning();
    try {
      // Use Node's setHeader to avoid type compat issues with Express typings on some environments
      res.setHeader('Location', `/payroll-events/by-ids?ids=${encodeURIComponent(String(inserted.id))}`);
    } catch {}
    return this.toDto(inserted);
  }

  @Patch(':id')
  @UseGuards(XTenantGuard)
  async update(@Param('id') idRaw: string, @Body() body: UpdatePayrollEventDTO): Promise<PayrollEventDTO> {
    const id = Number(idRaw);
    if (!Number.isFinite(id) || id <= 0) throw new BadRequestException('Invalid id');
    if (!body || typeof body !== 'object') throw new BadRequestException('Body required');

    const patch: any = {};
    if (body.description !== undefined) patch.descricao = body.description;
    if (body.type !== undefined) patch.tipo = body.type;
    if (body.amount !== undefined) patch.valor = body.amount as any;
    if (body.payrollId !== undefined) {
      const pid = Number(body.payrollId);
      if (!Number.isFinite(pid) || pid <= 0) throw new BadRequestException('payrollId must be > 0');
      const fp = await db.select({ id: folhasPagamento.id }).from(folhasPagamento).where(eq(folhasPagamento.id, pid)).limit(1);
      if (!fp?.length) throw new BadRequestException('payrollId does not exist');
      patch.folhaPagamentoId = pid;
    }
    if (!Object.keys(patch).length) throw new BadRequestException('No fields to update');

    const updated = await db.update(eventosFolha).set(patch).where(eq(eventosFolha.id, id)).returning();
    if (!updated?.length) throw new NotFoundException('event not found');
    return this.toDto(updated[0]);
  }

  @Delete(':id')
  @UseGuards(XTenantGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id') idRaw: string): Promise<void> {
    const id = Number(idRaw);
    if (!Number.isFinite(id) || id <= 0) throw new BadRequestException('Invalid id');
    const del = await db.delete(eventosFolha).where(eq(eventosFolha.id, id)).returning({ id: eventosFolha.id });
    if (!del?.length) throw new NotFoundException('event not found');
  }
}
