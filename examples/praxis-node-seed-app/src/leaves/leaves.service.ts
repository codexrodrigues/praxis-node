import { Injectable } from '@nestjs/common';
import { and, eq, gte, lte, or } from 'drizzle-orm';
import { db } from '../db/client';
import { feriasAfastamentos } from '../db/schema';
import type { LeaveDTO } from './leave.dto';
import type { LeaveType } from './schedule-leave.dto';

export interface ValidationIssue {
  code: string;
  message: string;
  details?: any;
}

export interface ValidationResult {
  ok: boolean;
  issues: ValidationIssue[];
  normalized?: { startDate: string; endDate: string; durationDays: number };
}

export interface PlanContextResult {
  types: LeaveType[];
  limits: { minNoticeDays: number; maxDays: number };
  existing: Array<{ id: number; type: LeaveType; startDate: string; endDate: string; notes?: string }>;
  suggestions: Array<{ startDate: string; endDate: string; durationDays: number }>;
}

const ALLOWED_TYPES: LeaveType[] = ['FERIAS', 'LICENCA', 'AFASTAMENTO'];

function parseEnvInt(name: string, def: number): number {
  const raw = process.env[name];
  const n = raw != null ? Number(raw) : NaN;
  return Number.isFinite(n) ? n : def;
}

function parseISO(d: string): Date {
  // Date.parse of 'YYYY-MM-DD' treats as UTC; ensure no timezone offset when formatting
  return new Date(d + 'T00:00:00Z');
}

function fmtISO(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function addDays(d: Date, days: number): Date {
  const nd = new Date(d.getTime());
  nd.setUTCDate(nd.getUTCDate() + days);
  return nd;
}

@Injectable()
export class LeavesService {
  getMinNoticeDays(): number {
    return parseEnvInt('LEAVE_MIN_NOTICE_DAYS', 0);
  }

  getMaxDays(): number {
    return parseEnvInt('LEAVE_MAX_DAYS', 30);
  }

  allowedTypes(): LeaveType[] {
    return [...ALLOWED_TYPES];
  }

  computeEndDate(startDate: string, durationDays: number): string {
    const s = parseISO(startDate);
    const end = addDays(s, Math.max(1, Math.floor(durationDays)) - 1);
    return fmtISO(end);
  }

  computeDurationDays(startDate: string, endDate: string): number {
    const s = parseISO(startDate).getTime();
    const e = parseISO(endDate).getTime();
    if (e < s) return 0;
    const diffMs = e - s;
    // inclusive of both ends
    return Math.floor(diffMs / (24 * 3600 * 1000)) + 1;
  }

  async findOverlaps(employeeId: number, startDate: string, endDate: string, excludeId?: number): Promise<any[]> {
    const where = and(
      eq(feriasAfastamentos.funcionarioId, employeeId),
      // overlap when NOT (newEnd < data_inicio OR newStart > data_fim) -> therefore: (newEnd >= data_inicio AND newStart <= data_fim)
      and(gte(endDate as any, feriasAfastamentos.dataInicio), lte(startDate as any, feriasAfastamentos.dataFim)),
    );
    const rows = await db
      .select({
        id: feriasAfastamentos.id,
        tipo: feriasAfastamentos.tipo,
        dataInicio: feriasAfastamentos.dataInicio,
        dataFim: feriasAfastamentos.dataFim,
        observacoes: feriasAfastamentos.observacoes,
      })
      .from(feriasAfastamentos)
      .where(where as any);
    // If excludeId provided, filter manually
    return excludeId ? rows.filter((r) => r.id !== excludeId) : rows;
  }

  async validateRange(
    employeeId: number,
    startDate: string,
    endDate: string,
    type?: LeaveType,
    excludeId?: number,
  ): Promise<ValidationResult> {
    const issues: ValidationIssue[] = [];

    // Type validation
    if (type && !ALLOWED_TYPES.includes(type)) {
      issues.push({ code: 'TYPE_INVALID', message: `Tipo inválido: ${type}` });
    }

    // Date order
    if (!startDate || !endDate) {
      issues.push({ code: 'RANGE_INCOMPLETE', message: 'startDate e endDate são obrigatórios' });
    } else {
      const s = parseISO(startDate);
      const e = parseISO(endDate);
      if (e.getTime() < s.getTime()) {
        issues.push({ code: 'INVALID_RANGE', message: 'startDate deve ser menor ou igual a endDate' });
      }
    }

    // Max days
    const maxDays = this.getMaxDays();
    const dur = startDate && endDate ? this.computeDurationDays(startDate, endDate) : 0;
    if (dur > maxDays) {
      issues.push({ code: 'MAX_DAYS_EXCEEDED', message: `Duração máxima excedida (${dur} > ${maxDays})`, details: { maxDays } });
    }

    // Notice
    const minNotice = this.getMinNoticeDays();
    if (minNotice > 0 && startDate) {
      const today = new Date();
      const todayUTC = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
      const minStart = addDays(todayUTC, minNotice);
      const s = parseISO(startDate);
      if (s.getTime() < minStart.getTime()) {
        issues.push({ code: 'NOTICE_VIOLATION', message: `Início deve respeitar aviso prévio de ${minNotice} dia(s)` });
      }
    }

    // Overlaps
    if (employeeId && startDate && endDate) {
      const overlaps = await this.findOverlaps(employeeId, startDate, endDate, excludeId);
      if (overlaps.length) {
        issues.push({ code: 'OVERLAP', message: 'Conflito de datas com agendamentos existentes', details: { overlaps } });
      }
    }

    return {
      ok: issues.length === 0,
      issues,
      normalized: startDate && endDate ? { startDate, endDate, durationDays: dur } : undefined,
    };
  }

  async planContext(employeeId: number, from: string, months: number): Promise<PlanContextResult> {
    const minNoticeDays = this.getMinNoticeDays();
    const maxDays = this.getMaxDays();
    const types = this.allowedTypes();

    const fromD = parseISO(from);
    const toD = new Date(fromD.getTime());
    toD.setUTCMonth(toD.getUTCMonth() + Math.max(0, Math.floor(months)));
    const to = fmtISO(toD);

    const existingRows = await db
      .select({
        id: feriasAfastamentos.id,
        tipo: feriasAfastamentos.tipo,
        dataInicio: feriasAfastamentos.dataInicio,
        dataFim: feriasAfastamentos.dataFim,
        observacoes: feriasAfastamentos.observacoes,
      })
      .from(feriasAfastamentos)
      .where(
        and(
          eq(feriasAfastamentos.funcionarioId, employeeId),
          // intersects [from, to]
          and(gte(feriasAfastamentos.dataFim, from as any), lte(feriasAfastamentos.dataInicio, to as any)),
        ) as any,
      );

    const existing = existingRows.map((r) => ({
      id: r.id,
      type: r.tipo as LeaveType,
      startDate: r.dataInicio as unknown as string,
      endDate: r.dataFim as unknown as string,
      notes: (r.observacoes ?? undefined) as any,
    }));

    // Simple suggestion heuristic: look for first available non-overlapping windows of common durations
    const durations = Array.from(new Set([5, 10, 15, maxDays].filter((n) => n > 0).map((n) => Math.min(n, maxDays))));
    const suggestions: Array<{ startDate: string; endDate: string; durationDays: number }> = [];

    const today = new Date();
    const todayUTC = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
    const minStart = addDays(todayUTC, minNoticeDays);

    let cursor = new Date(Math.max(fromD.getTime(), minStart.getTime()));
    while (cursor.getTime() <= toD.getTime() && suggestions.length < 6) {
      for (const d of durations) {
        const end = addDays(cursor, d - 1);
        if (end.getTime() > toD.getTime()) continue;
        // Check overlap against existing
        const cs = fmtISO(cursor);
        const ce = fmtISO(end);
        const conflict = existing.some((e) => !(ce < e.startDate || cs > e.endDate));
        if (!conflict) {
          suggestions.push({ startDate: cs, endDate: ce, durationDays: d });
          if (suggestions.length >= 6) break;
        }
      }
      cursor = addDays(cursor, 1);
    }

    return { types, limits: { minNoticeDays, maxDays }, existing, suggestions };
  }

  toDto(row: any): LeaveDTO {
    const f = row?.ferias_afastamentos ?? row;
    return {
      id: f.id,
      type: f.tipo,
      startDate: f.dataInicio,
      endDate: f.dataFim,
      notes: f.observacoes ?? undefined,
      employeeId: f.funcionarioId,
    } as LeaveDTO;
  }
}
