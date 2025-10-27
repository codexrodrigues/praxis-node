import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from '@nestjs/common';
import type { Request, Response } from 'express';
import { problemDetails } from './http-problem';

const STATUS_TITLES: Record<number, string> = {
  [HttpStatus.BAD_REQUEST]: 'Bad Request',
  [HttpStatus.UNAUTHORIZED]: 'Unauthorized',
  [HttpStatus.FORBIDDEN]: 'Forbidden',
  [HttpStatus.NOT_FOUND]: 'Not Found',
  [HttpStatus.CONFLICT]: 'Conflict',
  [HttpStatus.UNPROCESSABLE_ENTITY]: 'Unprocessable Entity',
  [HttpStatus.NOT_IMPLEMENTED]: 'Not Implemented',
  [HttpStatus.TOO_MANY_REQUESTS]: 'Too Many Requests',
  [HttpStatus.INTERNAL_SERVER_ERROR]: 'Internal Server Error',
};

function titleFor(status: number, fallback?: string): string {
  return STATUS_TITLES[status] ?? fallback ?? `HTTP ${status}`;
}

@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request>();

    // HttpException from Nest
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const response = exception.getResponse() as any;
      // Nest can return string or object; normalize
      let detail: any = undefined;
      let title: string | undefined = undefined;
      let errors: any = undefined;
      if (typeof response === 'string') {
        detail = response;
      } else if (response && typeof response === 'object') {
        // class-validator often sets message: string | string[] and error: string
        if (Array.isArray(response.message)) {
          errors = response.message;
          detail = 'Validation failed';
          title = response.error || titleFor(status);
        } else {
          detail = response.message ?? exception.message;
          title = response.error as string | undefined;
        }
      } else {
        detail = exception.message;
      }
      const body = problemDetails(status, titleFor(status, title), detail, {
        instance: req.originalUrl,
        errors,
      });
      return res.status(status).json(body);
    }

    // Unknown error → 500
    const status = HttpStatus.INTERNAL_SERVER_ERROR;
    const body = problemDetails(status, titleFor(status), 'An unexpected error occurred', {
      instance: req.originalUrl,
    });
    return res.status(status).json(body);
  }
}

