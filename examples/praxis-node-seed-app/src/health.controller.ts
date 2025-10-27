import { Controller, Get } from '@nestjs/common';

@Controller()
export class HealthController {
  @Get('/health')
  health() {
    return { status: 'ok', env: process.env.NODE_ENV || 'development' };
  }

  @Get('/ready')
  ready() {
    // Lightweight readiness probe; DB readiness is handled by migrations/seed steps
    return {
      status: 'ready',
      vercel: Boolean(process.env.VERCEL),
      node: process.version,
    };
  }
}

