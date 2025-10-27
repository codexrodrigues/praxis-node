import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import path from 'path';
import fs from 'fs';
import { db } from '../db/client';
import { funcionarios } from '../db/schema';

@Injectable()
export class DbBootstrapService implements OnApplicationBootstrap {
  private readonly logger = new Logger(DbBootstrapService.name);

  async onApplicationBootstrap() {
    const autoMigrate = (process.env.PRAXIS_AUTO_MIGRATE ?? 'true').toLowerCase() !== 'false';
    const autoSeed = (process.env.PRAXIS_AUTO_SEED ?? 'false').toLowerCase() === 'true';

    if (autoMigrate) {
      await this.tryMigrate();
    }

    if (autoSeed) {
      await this.trySeedFromJavaDataSql();
    }
  }

  private async tryMigrate() {
    try {
      const driver = (process.env.DB_DRIVER || '').toLowerCase();
      const migrationsFolder = path.resolve(process.cwd(), 'drizzle', 'migrations');
      if (!fs.existsSync(migrationsFolder)) {
        this.logger.warn(`Migrations folder not found: ${migrationsFolder}`);
        return;
      }
      if (driver === 'neon-http' || (process.env.DATABASE_URL || '').includes('neon.tech')) {
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        const { migrate } = require('drizzle-orm/neon-http/migrator');
        await migrate(db as any, { migrationsFolder });
      } else {
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        const { migrate } = require('drizzle-orm/node-postgres/migrator');
        await migrate(db as any, { migrationsFolder });
      }
      this.logger.log('Database migrations applied');
    } catch (e) {
      this.logger.warn(`Migration step skipped/failed: ${(e as Error)?.message}`);
    }
  }

  private async trySeedFromJavaDataSql() {
    try {
      // If we already have data, skip
      const existing = await (db as any).select().from(funcionarios).limit(1);
      if (Array.isArray(existing) && existing.length > 0) {
        this.logger.log('Seed skipped: funcionarios already has data');
        return;
      }

      // Locate data.sql from Java example
      // Repo root relative from seed app cwd: ../../..
      const sqlPath = path.resolve(process.cwd(), '../../../examples/praxis-backend-libs-sample-app/src/main/resources/data.sql');
      if (!fs.existsSync(sqlPath)) {
        this.logger.warn(`data.sql not found at ${sqlPath}`);
        return;
      }
      const sqlText = fs.readFileSync(sqlPath, 'utf-8');

      const driver = (process.env.DB_DRIVER || '').toLowerCase();
      if (driver === 'neon-http' || (process.env.DATABASE_URL || '').includes('neon.tech')) {
        this.logger.warn('Auto-seed from data.sql is not supported for neon-http; run db:seed via compose/psql');
        return;
      }

      // node-postgres: execute multi-statement SQL
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const { Pool } = require('pg');
      const pool = new Pool({ connectionString: process.env.DATABASE_URL });
      await pool.query(sqlText);
      await pool.end();
      this.logger.log('Seeded database from Java data.sql');
    } catch (e) {
      this.logger.warn(`Seed step skipped/failed: ${(e as Error)?.message}`);
    }
  }
}

