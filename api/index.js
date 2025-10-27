/* Vercel Serverless wrapper (JS) for the Nest app in examples/praxis-node-seed-app */
require('reflect-metadata');
// Preload libs so the bundler includes them even if imported from compiled dist
try {
  require('@nestjs/common');
  require('@nestjs/core');
  require('@nestjs/platform-express');
  require('@praxis/nest-preset');
  require('@praxis/crud');
  require('@praxis/drizzle-adapter');
  require('rxjs');
  require('class-validator');
  require('class-transformer');
  require('drizzle-orm');
  require('@neondatabase/serverless');
  require('pg');
  require('@nestjs/swagger');
} catch {}
const express = require('express');
const crypto = require('crypto');
const { ExpressAdapter } = require('@nestjs/platform-express');
const { NestFactory } = require('@nestjs/core');

let rateLimit;
try {
  const rl = require('express-rate-limit');
  rateLimit = (rl && (rl.default || rl.rateLimit)) || rl;
} catch {}

function hydrateDatabaseUrlEnv() {
  if (!process.env.DATABASE_URL) {
    const fallback =
      process.env.POSTGRES_URL ||
      process.env.VERCEL_POSTGRES_URL ||
      process.env.POSTGRES_PRISMA_URL ||
      process.env.POSTGRES_URL_NON_POOLING ||
      '';
    if (fallback) process.env.DATABASE_URL = fallback;
  }
  if (!process.env.DB_DRIVER) {
    const url = process.env.DATABASE_URL || '';
    if (url.includes('neon.tech') || process.env.VERCEL) process.env.DB_DRIVER = 'neon-http';
  }
  // Provide BUILD_TIME if not set (visible to /version)
  if (!process.env.BUILD_TIME) {
    try { process.env.BUILD_TIME = new Date().toISOString(); } catch {}
  }
}

const server = express();

// CORS for serverless (Vercel) — allow configured origins and handle preflight
try {
  const origins = String(process.env.CORS_ORIGINS || 'http://localhost:4003,http://localhost:4200')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  server.use((req, res, next) => {
    try {
      const origin = req.headers && req.headers.origin;
      if (origin && origins.includes(origin)) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
      }
      res.setHeader('Access-Control-Allow-Methods', 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Accept,Content-Type,Authorization,X-Tenant,Accept-Language,If-None-Match');
      res.setHeader('Access-Control-Expose-Headers', 'ETag,X-Schema-Hash');
      res.setHeader('Access-Control-Max-Age', '600');
      if (String(req.method || '').toUpperCase() === 'OPTIONS') {
        res.status(204).end();
        return;
      }
    } catch {}
    next();
  });
} catch {}

// No PT-BR path aliases; Node exposes canonical EN resource paths only

// Explicitly serve Swagger UI static assets to avoid 404s in serverless
try {
  const swaggerDist = require('swagger-ui-dist');
  const uiPath = (swaggerDist && (swaggerDist.getAbsoluteFSPath ? swaggerDist.getAbsoluteFSPath() : undefined)) ||
    (function() { try { return require('path').dirname(require.resolve('swagger-ui-dist/package.json')); } catch { return undefined; } })();
  if (uiPath) {
    server.use('/swagger', express.static(uiPath));
  }
} catch {}

try {
  server.set('trust proxy', Number(process.env.RATE_LIMIT_TRUST_PROXY || 1));
  const enabled = (process.env.RATE_LIMIT_ENABLED || 'true').toLowerCase() !== 'false';
  if (enabled && rateLimit) {
    const windowMs = Number(process.env.RATE_LIMIT_WINDOW_MS || 60000);
    const max = Number(process.env.RATE_LIMIT_MAX || 60);
    const perTenant = (process.env.RATE_LIMIT_PER_TENANT || 'false').toLowerCase() === 'true';
    server.use(rateLimit({
      windowMs,
      max,
      standardHeaders: true,
      legacyHeaders: false,
      keyGenerator: (req) => {
        const ip = String((req.ip || (req.headers['x-forwarded-for']||'').split(',')[0] || (req.connection&&req.connection.remoteAddress) || ''));
        if (perTenant) {
          const t = String(req.headers['x-tenant'] || '');
          return ip + ':' + t;
        }
        return ip;
      },
      skip: (req) => {
        const p = String(req.path || req.url || '');
        if (p === '/health' || p === '/ready' || p.startsWith('/swagger') || p === '/swagger-json') return true;
        return false;
      },
    }));
  }
} catch {}


// Consistent RateLimit headers (standard) - serverless
server.use((req, res, next) => {
  try {
    const rl = req && (req).rateLimit;
    if (rl) {
      const limit = Number((rl && rl.limit) ?? (process.env.RATE_LIMIT_MAX || 60));
      const remaining = Math.max(0, Number((rl && rl.remaining) ?? 0));
      const windowMs = Number(process.env.RATE_LIMIT_WINDOW_MS || 60000);
      const rt = rl && rl.resetTime;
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
function b64urlDecode(input) {
  try {
    return Buffer.from(input, 'base64url');
  } catch (_e) {
    // Fallback for older runtimes (not expected on Vercel Node 20)
    const pad = input.length % 4 === 2 ? '==' : input.length % 4 === 3 ? '=' : '';
    const s = input.replace(/-/g, '+').replace(/_/g, '/') + pad;
    return Buffer.from(s, 'base64');
  }
}

function safeEq(a, b) {
  if (!a || !b) return false;
  const ab = Buffer.isBuffer(a) ? a : Buffer.from(String(a));
  const bb = Buffer.isBuffer(b) ? b : Buffer.from(String(b));
  if (ab.length !== bb.length) return false;
  return crypto.timingSafeEqual(ab, bb);
}

function verifyHs256Jwt(token, secret) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) throw new Error('malformed');
  const [h, p, s] = parts;
  const header = JSON.parse(b64urlDecode(h).toString('utf-8'));
  if (header.alg !== 'HS256') throw new Error('alg');
  if (header.typ && String(header.typ).toUpperCase() !== 'JWT') throw new Error('typ');
  const payload = JSON.parse(b64urlDecode(p).toString('utf-8'));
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

function parseAuthHeader(req) {
  const raw = req.headers && (req.headers['authorization'] || req.headers['Authorization']);
  if (!raw) return undefined;
  const s = String(raw);
  if (!/^Bearer\s+/i.test(s)) return undefined;
  return s.replace(/^Bearer\s+/i, '').trim();
}

function shouldSkipAuth(req) {
  try {
    if (String(req.method || '').toUpperCase() === 'OPTIONS') return true; // CORS preflight
    const p = String(req.path || req.url || '');
    // Public routes: home, version, health/readiness
    if (p === '/' || p === '/version' || p === '/health' || p === '/ready') return true;
    // Swagger UI and JSON (docs) should be public
    if (p === '/swagger' || p.startsWith('/swagger') || p === '/swagger-json') return true;
    // Allow Vercel internal probes
    if (p.startsWith('/_vercel/')) return true;
    return false;
  } catch {
    return false;
  }
}

server.use((req, res, next) => {
  try {
    const enabled = (process.env.AUTH_ENABLED ?? (process.env.VERCEL ? 'true' : 'false')).toLowerCase() !== 'false';
    const disabled = (process.env.AUTH_DISABLED || '').toLowerCase() === 'true';
    if (!enabled || disabled || shouldSkipAuth(req)) return next();

    const token = parseAuthHeader(req);
    if (!token) {
      res.setHeader('WWW-Authenticate', 'Bearer realm="api", error="invalid_request"');
      return res.status(401).json({ error: 'missing_bearer_token' });
    }

    // Accept static API keys (comma-separated) as immediate fallback
    const apiKeys = String(process.env.AUTH_API_KEYS || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (apiKeys.length && apiKeys.some((k) => safeEq(Buffer.from(k), Buffer.from(token)))) {
      (req).user = { sub: 'api-key', method: 'api_key' };
      return next();
    }

    const secret = process.env.AUTH_JWT_SECRET;
    if (!secret) {
      // Fail-closed in production hosting
      return res.status(500).json({ error: 'auth_misconfigured' });
    }
    const payload = verifyHs256Jwt(token, secret);
    // Tenant claim enforcement
    const requireTenant = (process.env.AUTH_REQUIRE_TENANT || 'true').toLowerCase() === 'true';
    const claimName = process.env.AUTH_TENANT_CLAIM || 'tenant';
    const tenant = payload && payload[claimName];
    if (requireTenant) {
      const headerTenant = String((req.headers && req.headers['x-tenant']) || '');
      if (headerTenant && tenant && headerTenant !== tenant) {
        return res.status(403).json({ error: 'tenant_mismatch' });
      }
      // If header is missing but claim exists, inject for downstream usage
      if (!headerTenant && tenant) {
        req.headers['x-tenant'] = String(tenant);
      }
      if (!tenant) {
        return res.status(401).json({ error: 'tenant_required' });
      }
    }
    (req).user = payload;
    return next();
  } catch (e) {
    res.setHeader('WWW-Authenticate', 'Bearer realm="api", error="invalid_token"');
    return res.status(401).json({ error: 'invalid_token' });
  }
});

let isBootstrapped = false;
let bootstrapPromise = null;

async function bootstrapOnce() {
  if (isBootstrapped) return;
  if (!bootstrapPromise) {
    bootstrapPromise = (async () => {
      hydrateDatabaseUrlEnv();
      let AppModule;
      try {
        AppModule = require('./examples/praxis-node-seed-app/dist/app.module.js').AppModule;
      } catch (e) {
        AppModule = require('./examples/praxis-node-seed-app/src/app.module').AppModule;
      }
      const app = await NestFactory.create(AppModule, new ExpressAdapter(server), {
        logger: process.env.NODE_ENV === 'production' ? ['error', 'warn'] : ['log', 'error', 'warn'],
      });
      try {
        const { attachNestAppToExpress } = require('@praxis/nest-preset');
        await attachNestAppToExpress(app);
      } catch {}
      // Mount Swagger UI (public) with Bearer + X-Tenant authorize helpers
      try {
        const { SwaggerModule, DocumentBuilder } = require('@nestjs/swagger');
        const config = new DocumentBuilder()
          .setTitle('Praxis Node Seed')
          .setVersion('1.0')
          .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }, 'bearer')
          .addApiKey({ type: 'apiKey', in: 'header', name: 'X-Tenant' }, 'tenant')
          .build();
        const doc = SwaggerModule.createDocument(app, config);
        try { doc.security = [{ bearer: [] }, { tenant: [] }]; } catch {}
        SwaggerModule.setup('swagger', app, doc, { swaggerOptions: { persistAuthorization: true } });
      } catch {}
      await app.init();
      isBootstrapped = true;
    })();
  }
  return bootstrapPromise;
}

module.exports = async function handler(req, res) {
  await bootstrapOnce();
  return server(req, res);
};

module.exports.config = { runtime: 'nodejs20.x' };
