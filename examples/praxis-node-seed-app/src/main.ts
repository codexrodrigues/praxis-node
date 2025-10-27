import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { attachNestAppToExpress } from '@praxis/nest-preset';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { ProblemDetailsFilter } from './common/problem-details.filter';
import { sendProblem } from './common/http-problem';


let rateLimit: any;
try {
  // Lazy load to avoid hard dep during dev/test without install
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const rl = require('express-rate-limit');
  rateLimit = (rl?.default || rl?.rateLimit || rl);
} catch {}
import crypto from 'crypto';
// Lightweight .env loader (no hard dependency on dotenv)
(() => {
  try {
    // Try dotenv if installed
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    // In dev, allow .env to override existing envs
    const result = require('dotenv').config();
    if (process.env.NODE_ENV !== 'production' && result?.parsed) {
      for (const [k, v] of Object.entries(result.parsed)) {
        process.env[k] = v as string;
      }
    }
    return;
  } catch {}
  try {
    // Minimal fallback: parse .env if present
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const fs = require('fs');
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const path = require('path');
    const envPath = path.resolve(process.cwd(), '.env');
    if (!fs.existsSync(envPath)) return;
    const lines = String(fs.readFileSync(envPath)).split(/\r?\n/);
    const overwrite = process.env.NODE_ENV !== 'production';
    for (const raw of lines) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      const eq = line.indexOf('=');
      if (eq === -1) continue;
      const key = line.slice(0, eq).trim();
      let val = line.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (overwrite || process.env[key] === undefined) process.env[key] = val;
    }
  } catch {
    // ignore
  }
})();

// Provide BUILD_TIME at runtime if not set (used by /version)
if (!process.env.BUILD_TIME) {
  try {
    process.env.BUILD_TIME = new Date().toISOString();
  } catch {}
}

async function bootstrap() {
  const { AppModule } = await import('./app.module');
  const app = await NestFactory.create(AppModule);
  // No PT-BR path aliases in standalone; use canonical EN resource paths
  // CORS — allow dev hosts and configured origins (preflight before auth)
  try {
    const origins = String(process.env.CORS_ORIGINS || 'http://localhost:4003,http://localhost:4200')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    app.enableCors({
      origin: (origin, cb) => {
        if (!origin) return cb(null, true); // non-browser or same-origin
        const ok = origins.some((o) => o === origin);
        return cb(ok ? null : new Error('CORS not allowed'), ok);
      },
      methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
      allowedHeaders: 'Accept,Content-Type,Authorization,X-Tenant,Accept-Language,If-None-Match',
      exposedHeaders: 'ETag,X-Schema-Hash',
      credentials: false,
      maxAge: 600,
    });
  } catch {}
  // Global validation and error envelope
  app.useGlobalPipes(new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    validationError: { target: false, value: false },
  }));
  app.useGlobalFilters(new ProblemDetailsFilter());

  // Trust proxy for correct client IPs (behind proxies/load balancers)
  try {
    const instance: any = app.getHttpAdapter().getInstance();
    const trust = Number(process.env.RATE_LIMIT_TRUST_PROXY ?? 1);
    instance.set?.('trust proxy', trust);
  } catch {}

  // Global rate limit (Express middleware)
  try {
    const enabled = (process.env.RATE_LIMIT_ENABLED ?? 'true').toLowerCase() !== 'false';
    if (enabled && rateLimit) {
      const windowMs = Number(process.env.RATE_LIMIT_WINDOW_MS ?? 60_000);
      const max = Number(process.env.RATE_LIMIT_MAX ?? 60);
      const perTenant = (process.env.RATE_LIMIT_PER_TENANT ?? 'false').toLowerCase() === 'true';
      app.use(
        rateLimit({
          windowMs,
          max,
          standardHeaders: true,
          legacyHeaders: false,
          handler: (req: any, res: any /*, next: any*/) => {
            try {
              const rl = (req as any).rateLimit;
              const limit = Number(rl?.limit ?? max);
              const windowMsLocal = Number(process.env.RATE_LIMIT_WINDOW_MS ?? windowMs);
              const rt: any = rl?.resetTime;
              const resetSec = (() => {
                const t = rt instanceof Date ? rt.getTime() : (typeof rt === 'number' ? rt : Date.now() + windowMsLocal);
                return Math.max(0, Math.ceil((t - Date.now()) / 1000));
              })();
              res.setHeader('RateLimit-Limit', String(limit));
              res.setHeader('RateLimit-Remaining', '0');
              res.setHeader('RateLimit-Reset', String(resetSec));
              res.setHeader('Retry-After', String(resetSec));
            } catch {}
            return sendProblem(res, 429, 'Too Many Requests', 'rate_limited', { code: 'rate_limited' });
          },
          keyGenerator: (req: any) => {
            const ip = String(
              req.ip || (req.headers?.['x-forwarded-for'] as string)?.split(',')[0] || req.connection?.remoteAddress || '',
            );
            if (perTenant) {
              const tenant = String((req.headers?.['x-tenant'] as string) || '');
              return `${ip}:${tenant}`;
            }
            return ip;
          },
          skip: (req: any) => {
            const p = String(req.path || req.url || '');
            if (p === '/health' || p === '/ready') return true;
            if (p.startsWith('/swagger') || p === '/swagger-json') return true;
            return false;
          },
        }),
      );
    }
  } catch {}

  
  // Consistent RateLimit headers (standard)
  app.use((req: any, res: any, next: any) => {
    try {
      const rl = (req as any).rateLimit;
      if (rl) {
        const limit = Number(rl.limit ?? (process.env.RATE_LIMIT_MAX ?? 60));
        const remaining = Math.max(0, Number(rl.remaining ?? 0));
        const windowMs = Number(process.env.RATE_LIMIT_WINDOW_MS ?? 60_000);
        const rt: any = (rl as any).resetTime;
        const resetSec = (() => {
          const t = rt instanceof Date ? rt.getTime() : (typeof rt === 'number' ? rt : Date.now() + windowMs);
          return Math.max(0, Math.ceil((t - Date.now()) / 1000));
        })();
        res.setHeader('RateLimit-Limit', String(limit));
        res.setHeader('RateLimit-Remaining', String(remaining));
        res.setHeader('RateLimit-Reset', String(resetSec));
      }
    } catch {}
    next();
  });

  // ---- Lightweight Bearer auth (HS256 or static API keys) ----
  function b64urlDecode(input: string): Buffer {
    try {
      return Buffer.from(input, 'base64url');
    } catch {
      const pad = input.length % 4 === 2 ? '==' : input.length % 4 === 3 ? '=' : '';
      const s = input.replace(/-/g, '+').replace(/_/g, '/') + pad;
      return Buffer.from(s, 'base64');
    }
  }

  function safeEq(a: Buffer | string, b: Buffer | string): boolean {
    const ab = Buffer.isBuffer(a) ? a : Buffer.from(String(a));
    const bb = Buffer.isBuffer(b) ? b : Buffer.from(String(b));
    if (ab.length !== bb.length) return false;
    return crypto.timingSafeEqual(ab, bb);
  }

  function verifyHs256Jwt(token: string, secret: string): any {
    const parts = String(token || '').split('.');
    if (parts.length !== 3) throw new Error('malformed');
    const [h, p, s] = parts;
    const header = JSON.parse(b64urlDecode(h).toString('utf-8')) as any;
    if (header.alg !== 'HS256') throw new Error('alg');
    if (header.typ && String(header.typ).toUpperCase() !== 'JWT') throw new Error('typ');
    const payload = JSON.parse(b64urlDecode(p).toString('utf-8')) as any;
    const exp = payload.exp != null ? Number(payload.exp) : undefined;
    const nbf = payload.nbf != null ? Number(payload.nbf) : undefined;
    const iat = payload.iat != null ? Number(payload.iat) : undefined;
    const nowSec = Math.floor(Date.now() / 1000);
    const skew = Number(process.env.AUTH_CLOCK_TOLERANCE_SEC || 5);
    if (exp != null && nowSec > exp + skew) throw new Error('expired');
    if (nbf != null && nowSec + skew < nbf) throw new Error('not_before');
    if (iat != null && iat - skew > nowSec) throw new Error('iat_future');
    const mac = crypto.createHmac('sha256', Buffer.from(String(secret))).update(h + '.' + p).digest('base64url');
    if (!safeEq(Buffer.from(mac), Buffer.from(s))) throw new Error('signature');
    const iss = process.env.AUTH_ISSUER;
    if (iss && payload.iss !== iss) throw new Error('issuer');
    const aud = process.env.AUTH_AUDIENCE;
    if (aud) {
      const audOk = Array.isArray(payload.aud) ? payload.aud.includes(aud) : payload.aud === aud;
      if (!audOk) throw new Error('audience');
    }
    return payload;
  }

  function parseAuthHeader(req: any): string | undefined {
    const raw = req?.headers?.['authorization'] || req?.headers?.['Authorization'];
    if (!raw) return undefined;
    const s = String(raw);
    if (!/^Bearer\s+/i.test(s)) return undefined;
    return s.replace(/^Bearer\s+/i, '').trim();
  }

  function shouldSkipAuth(req: any): boolean {
    try {
      if (String(req.method || '').toUpperCase() === 'OPTIONS') return true; // CORS preflight
      const p = String(req.path || req.url || '');
      if (p === '/' || p === '/version' || p === '/health' || p === '/ready') return true;
      if (p === '/swagger' || p.startsWith('/swagger') || p === '/swagger-json') return true;
      if (p.startsWith('/_vercel/')) return true;
      return false;
    } catch {
      return false;
    }
  }

  app.use((req: any, res: any, next: any) => {
    try {
      const enabled = (process.env.AUTH_ENABLED ?? (process.env.VERCEL ? 'true' : 'false')).toLowerCase() !== 'false';
      const disabled = (process.env.AUTH_DISABLED || '').toLowerCase() === 'true';
      if (!enabled || disabled || shouldSkipAuth(req)) return next();

      const token = parseAuthHeader(req);
      if (!token) {
        res.setHeader('WWW-Authenticate', 'Bearer realm="api", error="invalid_request"');
        return sendProblem(res, 401, 'Unauthorized', 'missing_bearer_token', { code: 'missing_bearer_token' });
      }

      const apiKeys = String(process.env.AUTH_API_KEYS || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (apiKeys.length && apiKeys.some((k) => safeEq(Buffer.from(k), Buffer.from(token)))) {
        (req as any).user = { sub: 'api-key', method: 'api_key' };
        return next();
      }

      const secret = process.env.AUTH_JWT_SECRET;
      if (!secret) {
        return sendProblem(res, 500, 'Internal Server Error', 'auth_misconfigured', { code: 'auth_misconfigured' });
      }
      const payload = verifyHs256Jwt(token, secret);
      const requireTenant = (process.env.AUTH_REQUIRE_TENANT || 'true').toLowerCase() === 'true';
      const claimName = process.env.AUTH_TENANT_CLAIM || 'tenant';
      const tenant = payload && payload[claimName];
      if (requireTenant) {
        const headerTenant = String((req?.headers?.['x-tenant'] as string) || '');
        if (headerTenant && tenant && headerTenant !== tenant) {
          return sendProblem(res, 403, 'Forbidden', 'tenant_mismatch', { code: 'tenant_mismatch' });
        }
        if (!headerTenant && tenant) {
          req.headers['x-tenant'] = String(tenant);
        }
        if (!tenant) {
          res.setHeader('WWW-Authenticate', 'Bearer realm="api", error="invalid_token"');
          return sendProblem(res, 401, 'Unauthorized', 'tenant_required', { code: 'tenant_required' });
        }
      }
      (req as any).user = payload;
      return next();
    } catch {
      res.setHeader('WWW-Authenticate', 'Bearer realm="api", error="invalid_token"');
      return sendProblem(res, 401, 'Unauthorized', 'invalid_token', { code: 'invalid_token' });
    }
  });

  await attachNestAppToExpress(app);

  const config = new DocumentBuilder()
    .setTitle('Praxis Node Seed')
    .setVersion('1.0')
    .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }, 'bearer')
    .addApiKey({ type: 'apiKey', in: 'header', name: 'X-Tenant' }, 'tenant')
    .build();
  const doc = SwaggerModule.createDocument(app, config);
  try { (doc as any).security = [{ bearer: [] }, { tenant: [] }]; } catch {}
  SwaggerModule.setup('swagger', app, doc, { swaggerOptions: { persistAuthorization: true } });

  const port = process.env.PORT ? Number(process.env.PORT) : 3000;
  await app.listen(port);
  // eslint-disable-next-line no-console
  console.log(`Seed app listening on http://localhost:${port}`);
}

bootstrap();
