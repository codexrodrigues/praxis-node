import type { Request, Response } from 'express';

export interface ProblemDetails {
  type?: string;
  title: string;
  status: number;
  detail?: any;
  instance?: string;
  // Optional machine-readable code for clients
  code?: string;
  // Optional validation errors or structured errors
  errors?: any;
}

export function problemDetails(status: number, title: string, detail?: any, opts?: { type?: string; instance?: string; code?: string; errors?: any }): ProblemDetails {
  const type = opts?.type ?? `https://httpstatuses.io/${status}`;
  return {
    type,
    title,
    status,
    detail,
    instance: opts?.instance,
    code: opts?.code,
    errors: opts?.errors,
  } as ProblemDetails;
}

export function sendProblem(res: Response, status: number, title: string, detail?: any, opts?: { type?: string; instance?: string; code?: string; errors?: any }) {
  const inst = (opts?.instance ?? (res as any)?.req?.originalUrl) as string | undefined;
  const body = problemDetails(status, title, detail, { ...opts, instance: inst });
  res.status(status).json(body);
}

