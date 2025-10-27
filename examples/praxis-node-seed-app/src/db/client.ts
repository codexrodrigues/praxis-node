/*
 * DB Client factory for Node (pg Pool) and Serverless (Neon HTTP) runtimes.
 * Select driver via env DB_DRIVER:
 *  - 'node-postgres' (default): uses pg Pool + drizzle-orm/node-postgres
 *  - 'neon-http': uses @neondatabase/serverless + drizzle-orm/neon-http
 *
 * Notes (serverless stability):
 *  - For Neon HTTP, enable fetch connection cache and retry briefly on
 *    "Failed to acquire permit" bursts to smooth cold-start spikes.
 *  - For pg Pool, use conservative pool limits to avoid exhausting Neon.
 */

const DB_DRIVER = process.env.DB_DRIVER || (process.env.DATABASE_URL?.includes('neon.tech') ? 'neon-http' : 'node-postgres');
const DATABASE_URL = process.env.DATABASE_URL!;

let db: any;

if (DB_DRIVER === 'neon-http') {
  // Lazy-require to avoid build errors when package is not installed locally
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { neon, neonConfig } = require('@neondatabase/serverless');
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { drizzle } = require('drizzle-orm/neon-http');

  // Reuse HTTP connections within the same process to reduce connection pressure
  try { neonConfig.fetchConnectionCache = true; } catch {}

  // Optional local concurrency limiter (per-instance), configured via DB_CONCURRENCY_LIMIT
  const makeLimiter = (limit: number | undefined) => {
    const n = Number(limit || 0);
    if (!Number.isFinite(n) || n <= 0) return undefined as any;
    let active = 0;
    const q: Array<() => void> = [];
    const next = () => {
      active--;
      const fn = q.shift();
      if (fn) fn();
    };
    return async function run<T>(task: () => Promise<T>): Promise<T> {
      if (active >= n) await new Promise<void>((r) => q.push(r));
      active++;
      try {
        return await task();
      } finally {
        next();
      }
    };
  };

  // Retry helper specialized for Neon "permit" bursts
  const withRetry = async <T>(fn: () => Promise<T>) => {
    const max = Number(process.env.DB_RETRY_MAX || 3);
    const baseDelay = Number(process.env.DB_RETRY_BASE_DELAY_MS || 50);
    let attempt = 0;
    // eslint-disable-next-line no-constant-condition
    while (true) {
      try {
        return await fn();
      } catch (e: any) {
        const msg = String(e?.message || e || '');
        const isPermit = msg.includes('Failed to acquire permit') || msg.includes('Too many database connection attempts');
        if (!isPermit || attempt >= max) throw e;
        const jitter = Math.floor(Math.random() * baseDelay);
        const delay = baseDelay * Math.pow(2, attempt++) + jitter;
        await new Promise((r) => setTimeout(r, delay));
      }
    }
  };

  const baseSql = neon(DATABASE_URL);
  const limiter = makeLimiter(Number(process.env.DB_CONCURRENCY_LIMIT));
  // Wrap the neon query function with a Proxy to preserve tagged template semantics and helpers (e.g., .array)
  const sql: any = new Proxy(baseSql, {
    apply(target, thisArg, args) {
      const invoke = () => Promise.resolve(Reflect.apply(target as any, thisArg, args as any));
      const task = () => withRetry(invoke);
      return limiter ? limiter(task) : task();
    },
    get(target, prop, receiver) {
      const v: any = Reflect.get(target as any, prop, receiver);
      if (typeof v === 'function') {
        return new Proxy(v, {
          apply(fnTarget, thisArg, args) {
            const invoke = () => Promise.resolve(Reflect.apply(fnTarget as any, thisArg, args as any));
            const task = () => withRetry(invoke);
            return limiter ? limiter(task) : task();
          },
        });
      }
      return v;
    },
  });
  db = drizzle(sql);
} else {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { drizzle } = require('drizzle-orm/node-postgres');
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { Pool } = require('pg');
  // Optional SSL support for managed Postgres providers
  const sslMode = String(process.env.PGSSLMODE || '').toLowerCase();
  const sslEnv = String(process.env.DATABASE_SSL || '').toLowerCase();
  const inferSsl = /sslmode=(require|prefer)/i.test(DATABASE_URL || '');
  const useSsl = sslMode === 'require' || sslEnv === 'true' || inferSsl;
  const pool = new Pool({
    connectionString: DATABASE_URL,
    ssl: useSsl ? { rejectUnauthorized: false } : undefined,
    // Conservative pool to play nice with serverless & Neon
    max: Number(process.env.PG_POOL_MAX || 5),
    idleTimeoutMillis: Number(process.env.PG_IDLE_TIMEOUT_MS || 10_000),
    connectionTimeoutMillis: Number(process.env.PG_CONNECTION_TIMEOUT_MS || 5_000),
    keepAlive: true,
    // Server-side timeout (ms) for statements; supported by pg >=8.10 via SET on connect
    statement_timeout: Number(process.env.PG_STATEMENT_TIMEOUT_MS || 30_000),
    // Client-side query timeout (ms); 0 disables client timer
    query_timeout: Number(process.env.PG_QUERY_TIMEOUT_MS || 0),
  });
  db = drizzle(pool);
}

export { db };
