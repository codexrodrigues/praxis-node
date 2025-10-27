import { DynamicModule, INestApplication, Module, OnModuleInit, Provider } from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ETagInterceptor } from './interceptors/etag.interceptor';
import { SchemasController } from './schemas/schemas.controller';
import type { Request } from 'express';
import { registerOpenApiGroup, OpenApiGroupDef } from './util/openapi-group-resolver';

export type TenantResolver = (req: Request) => string;
export const TENANT_RESOLVER = Symbol('praxis:tenant-resolver');
export let resolveTenant: TenantResolver = (req: Request) => String((req?.headers?.['x-tenant'] as string) || '');

export interface PraxisPresetOptions {
  strongEtag?: boolean;
  schemasRoute?: string; // default '/schemas/filtered'
  tenantResolver?: TenantResolver; // default: reads 'x-tenant' header
  globalGuards?: any[]; // optional global guards
  apiPrefix?: string; // optional global API prefix (e.g. '/api')
  openApiGroups?: OpenApiGroupDef[]; // optional OpenAPI groups registration
}

@Module({
  controllers: [SchemasController],
  providers: [
    { provide: APP_INTERCEPTOR, useClass: ETagInterceptor },
  ],
})
export class PraxisPresetModule implements OnModuleInit {
  static forRoot(opts: PraxisPresetOptions = {}): DynamicModule {
    process.env.PRAXIS_STRONG_ETAG = opts.strongEtag === false ? 'false' : 'true';
    if (opts.schemasRoute) process.env.PRAXIS_SCHEMAS_ROUTE = opts.schemasRoute;
    if (opts.apiPrefix) process.env.PRAXIS_API_PREFIX = normalizePrefix(opts.apiPrefix);
    // Register OpenAPI groups when provided
    if (Array.isArray(opts.openApiGroups)) {
      for (const g of opts.openApiGroups) {
        if (g && g.name && g.patterns && g.patterns.length > 0) {
          registerOpenApiGroup(g.name, g.patterns);
        }
      }
    }
    const providers: Provider[] = [];
    // Tenant resolver provider (default: header x-tenant)
    const defaultResolver: TenantResolver = (req) => String((req?.headers?.['x-tenant'] as string) || '');
    resolveTenant = opts.tenantResolver || defaultResolver;
    // Optional global guards
    if (Array.isArray(opts.globalGuards)) {
      for (const g of opts.globalGuards) {
        providers.push({ provide: APP_GUARD, useClass: g });
      }
    }
    return {
      module: PraxisPresetModule,
      global: true,
      providers,
      controllers: [SchemasController],
      exports: [],
    };
  }

  onModuleInit() {
    // nothing by default
  }
}

export async function attachNestAppToExpress(app: INestApplication) {
  const httpAdapter = app.getHttpAdapter();
  const instance: any = httpAdapter.getInstance(); // express
  instance.locals.nestApp = app;
}

// Optional helper for consumers that prefer setGlobalPrefix
export function applyGlobalPrefix(app: INestApplication, prefix?: string) {
  const p = normalizePrefix(prefix);
  if (!p) return;
  app.setGlobalPrefix(p.replace(/^\/+/, ''));
  process.env.PRAXIS_API_PREFIX = p;
}

function normalizePrefix(prefix?: string): string | undefined {
  if (!prefix) return undefined;
  let p = String(prefix).trim();
  if (!p) return undefined;
  if (!p.startsWith('/')) p = '/' + p;
  // drop trailing slash
  p = p.replace(/\/$/, '');
  return p;
}

// Re-export group registration API for convenience
export { registerOpenApiGroup } from './util/openapi-group-resolver';
