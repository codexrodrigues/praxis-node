import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { ApiQuery } from '@nestjs/swagger';
import { eq, sql } from 'drizzle-orm';
import { db } from '../db/client';
import { feriasAfastamentos } from '../db/schema';
import { XTenantGuard } from '../security/x-tenant.guard';
import { LeaveDTO } from './leave.dto';
import { ScheduleLeaveDTO } from './schedule-leave.dto';
import { UpdateLeaveDTO } from './update-leave.dto';
import { ValidateLeaveDTO } from './validate-leave.dto';
import { LeavesService } from './leaves.service';

@Controller('leaves')
export class LeavesMutationsController {
  constructor(private readonly svc: LeavesService) {}

  @Post('schedule')
  @UseGuards(XTenantGuard)
  async schedule(@Body() body: ScheduleLeaveDTO, @Res({ passthrough: true }) res: Response): Promise<LeaveDTO> {
    if (!body) throw new BadRequestException('Body required');
    const employeeId = Number(body.employeeId);
    if (!Number.isFinite(employeeId) || employeeId <= 0) throw new BadRequestException('employeeId must be > 0');
    if (!body.startDate) throw new BadRequestException('startDate required');

    let endDate = body.endDate;
    if (!endDate) {
      const d = Number(body.durationDays);
      if (!Number.isFinite(d) || d <= 0) throw new BadRequestException('Provide endDate or valid durationDays');
      endDate = this.svc.computeEndDate(body.startDate, d);
    }

    const type = body.type;
    const v = await this.svc.validateRange(employeeId, body.startDate, endDate, type);
    if (!v.ok) {
      const hasOverlap = v.issues.some((i) => i.code === 'OVERLAP');
      if (hasOverlap) throw new ConflictException(v);
      throw new BadRequestException(v);
    }

    const [inserted] = await db
      .insert(feriasAfastamentos)
      .values({
        funcionarioId: employeeId as any,
        tipo: type || 'FERIAS',
        dataInicio: body.startDate as any,
        dataFim: endDate as any,
        observacoes: body.notes,
      })
      .returning();
    // Set Location header to canonical retrieval URL
    try {
      // Use Node's setHeader to avoid type compat issues with Express typings on some environments
      res.setHeader('Location', `/leaves/by-ids?ids=${encodeURIComponent(String(inserted.id))}`);
    } catch {}
    // 201 Created default for POST
    return this.svc.toDto(inserted);
  }

  @Patch(':id')
  @UseGuards(XTenantGuard)
  async update(@Param('id') idRaw: string, @Body() body: UpdateLeaveDTO): Promise<LeaveDTO> {
    const id = Number(idRaw);
    if (!Number.isFinite(id) || id <= 0) throw new BadRequestException('Invalid id');
    if (!body || typeof body !== 'object') throw new BadRequestException('Body required');

    // Load current
    const curRows = await db
      .select({
        id: feriasAfastamentos.id,
        funcionarioId: feriasAfastamentos.funcionarioId,
        tipo: feriasAfastamentos.tipo,
        dataInicio: feriasAfastamentos.dataInicio,
        dataFim: feriasAfastamentos.dataFim,
        observacoes: feriasAfastamentos.observacoes,
      })
      .from(feriasAfastamentos)
      .where(eq(feriasAfastamentos.id, id))
      .limit(1);
    if (!curRows?.length) throw new NotFoundException('leave not found');
    const cur = curRows[0];

    const patch: any = {};
    const employeeId = body.employeeId != null ? Number(body.employeeId) : cur.funcionarioId;
    if (body.employeeId != null && (!Number.isFinite(employeeId) || employeeId <= 0)) {
      throw new BadRequestException('employeeId must be > 0');
    }

    const startDate = body.startDate ?? (cur.dataInicio as unknown as string);
    let endDate: string | undefined = body.endDate ?? (cur.dataFim as unknown as string);
    if (body.durationDays != null) {
      const d = Number(body.durationDays);
      if (!Number.isFinite(d) || d <= 0) throw new BadRequestException('durationDays must be > 0');
      endDate = this.svc.computeEndDate(startDate, d);
    }

    const type = body.type ?? (cur.tipo as any);
    const v = await this.svc.validateRange(employeeId, startDate, endDate!, type, id);
    if (!v.ok) {
      const hasOverlap = v.issues.some((i) => i.code === 'OVERLAP');
      if (hasOverlap) throw new ConflictException(v);
      throw new BadRequestException(v);
    }

    if (body.employeeId !== undefined) patch.funcionarioId = employeeId;
    if (body.type !== undefined) patch.tipo = type;
    if (body.startDate !== undefined) patch.dataInicio = startDate as any;
    if (body.endDate !== undefined || body.durationDays !== undefined) patch.dataFim = endDate as any;
    if (body.notes !== undefined) patch.observacoes = body.notes ?? null;
    if (!Object.keys(patch).length) throw new BadRequestException('No fields to update');

    const updated = await db.update(feriasAfastamentos).set(patch).where(eq(feriasAfastamentos.id, id)).returning();
    return this.svc.toDto(updated[0]);
  }

  @Delete(':id')
  @UseGuards(XTenantGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id') idRaw: string): Promise<unknown> {
    const id = Number(idRaw);
    if (!Number.isFinite(id) || id <= 0) throw new BadRequestException('Invalid id');
    // Check existence first to ensure 404 and avoid DELETE ... RETURNING on serverless drivers
    const exists = await db
      .select({ id: feriasAfastamentos.id })
      .from(feriasAfastamentos)
      .where(eq(feriasAfastamentos.id, id))
      .limit(1);
    if (!exists?.length) throw new NotFoundException('leave not found');

    // Perform deletion without returning to avoid serverless driver issues
    const driver = (process.env.DB_DRIVER || '').toLowerCase();
    const enableLogs = (process.env.LEAVES_DELETE_LOGS || '').toLowerCase() === 'true';

    try {
      if (driver === 'neon-http') {
        // Fallback for serverless Neon driver: execute raw SQL via drizzle sql tagged template
        await (db as any).execute(sql`delete from ferias_afastamentos where id = ${id}`);
      } else {
        await db.delete(feriasAfastamentos).where(eq(feriasAfastamentos.id, id));
      }
    } catch (e) {
      // On driver error (e.g., serverless limitations), re-check existence.
      // If no longer exists, treat as success (204). Otherwise, propagate error.
      try {
        const post = await db
          .select({ id: feriasAfastamentos.id })
          .from(feriasAfastamentos)
          .where(eq(feriasAfastamentos.id, id))
          .limit(1);
        if (!post?.length) {
          if (enableLogs) {
            // eslint-disable-next-line no-console
            console.warn(`[leaves.delete] Suppressed driver error on delete id=${id}: ${(e as Error)?.message}`);
          }
          return ''; // 204 with zero-length body; avoids ETag hash on undefined
        }
      } catch (recheckErr) {
        if (enableLogs) {
          // eslint-disable-next-line no-console
          console.warn(`[leaves.delete] Error during re-check after delete id=${id}: ${(recheckErr as Error)?.message}`);
        }
      }
      throw e;
    }
    // No content body (204)
    return '';
  }

  @Post('validate')
  @UseGuards(XTenantGuard)
  async validate(@Body() body: ValidateLeaveDTO) {
    if (!body) throw new BadRequestException('Body required');
    const employeeId = body.employeeId != null ? Number(body.employeeId) : NaN;
    const sd = body.startDate;
    let ed = body.endDate;
    if (!ed && body.durationDays != null && sd) {
      const d = Number(body.durationDays);
      if (Number.isFinite(d) && d > 0) ed = this.svc.computeEndDate(sd, d);
    }
    const v = await this.svc.validateRange(employeeId, sd as any, ed as any, body.type);
    return v;
  }

  @Get('plan/context')
  @UseGuards(XTenantGuard)
  @ApiQuery({ name: 'employeeId', required: true })
  @ApiQuery({ name: 'from', required: true, description: 'YYYY-MM-DD' })
  @ApiQuery({ name: 'months', required: false, description: 'Quantidade de meses (default 2)' })
  async planContext(@Query('employeeId') employeeIdRaw: string, @Query('from') from: string, @Query('months') monthsRaw?: string) {
    const employeeId = Number(employeeIdRaw);
    if (!Number.isFinite(employeeId) || employeeId <= 0) throw new BadRequestException('employeeId invalid');
    if (!from) throw new BadRequestException('from required');
    const months = monthsRaw != null ? Number(monthsRaw) : 2;
    if (!Number.isFinite(months) || months <= 0) throw new BadRequestException('months invalid');
    return this.svc.planContext(employeeId, from, months);
  }
}
