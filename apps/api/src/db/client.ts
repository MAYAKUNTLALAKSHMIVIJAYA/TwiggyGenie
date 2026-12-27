import fs from 'node:fs';
import crypto from 'node:crypto';
import pg from 'pg';
import { PGlite } from '@electric-sql/pglite';
import { env } from '../config/env.js';
import { SCHEMA_SQL } from './schema-sql.js';

export interface QueryExecutor {
  query<T = Record<string, unknown>>(text: string, params?: unknown[]): Promise<{ rows: T[]; rowCount: number }>;
}

export interface DatabaseClient extends QueryExecutor {
  mode: 'postgres' | 'pglite';
  transaction<T>(fn: (tx: QueryExecutor) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

export function newId(prefix = 'id'): string {
  return `${prefix}_${crypto.randomBytes(10).toString('base64url')}`;
}

let dbInstance: DatabaseClient | null = null;
let initPromise: Promise<DatabaseClient> | null = null;

function shouldUseExternalPostgres(): boolean {
  if (env.PGLITE_MEMORY) return false;
  if (!env.DATABASE_URL) return false;
  if (env.DATABASE_URL.includes('USER:PASSWORD@HOST')) return false;
  return env.DATABASE_URL.startsWith('postgres://') || env.DATABASE_URL.startsWith('postgresql://');
}

async function createPostgresClient(): Promise<DatabaseClient> {
  const pool = new pg.Pool({
    connectionString: env.DATABASE_URL,
    ssl: env.DATABASE_URL.includes('sslmode=require') || env.DATABASE_URL.includes('neon.tech')
      ? { rejectUnauthorized: false }
      : undefined,
    max: 10,
  });

  // Ensure schema exists (idempotent; safe alongside Prisma migrations)
  await pool.query(SCHEMA_SQL);

  return {
    mode: 'postgres',
    async query<T = Record<string, unknown>>(text: string, params: unknown[] = []) {
      const res = await pool.query(text, params);
      return { rows: res.rows as T[], rowCount: res.rowCount ?? res.rows.length };
    },
    async transaction<T>(fn: (tx: QueryExecutor) => Promise<T>): Promise<T> {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const tx: QueryExecutor = {
          async query<R = Record<string, unknown>>(text: string, params: unknown[] = []) {
            const res = await client.query(text, params);
            return { rows: res.rows as R[], rowCount: res.rowCount ?? res.rows.length };
          },
        };
        const result = await fn(tx);
        await client.query('COMMIT');
        return result;
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    },
    async close() {
      await pool.end();
    },
  };
}

async function createPgliteClient(): Promise<DatabaseClient> {
  let pgLite: PGlite;
  if (env.PGLITE_MEMORY) {
    pgLite = new PGlite();
  } else {
    fs.mkdirSync(env.PGLITE_DATA_DIR, { recursive: true });
    pgLite = new PGlite(env.PGLITE_DATA_DIR);
  }
  await pgLite.waitReady;
  await pgLite.exec(SCHEMA_SQL);

  return {
    mode: 'pglite',
    async query<T = Record<string, unknown>>(text: string, params: unknown[] = []) {
      const res = await pgLite.query<T>(text, params);
      return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
    },
    async transaction<T>(fn: (tx: QueryExecutor) => Promise<T>): Promise<T> {
      return pgLite.transaction(async (trx) => {
        const tx: QueryExecutor = {
          async query<R = Record<string, unknown>>(text: string, params: unknown[] = []) {
            const res = await trx.query<R>(text, params);
            return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
          },
        };
        return fn(tx);
      });
    },
    async close() {
      await pgLite.close();
    },
  };
}

export async function getDb(): Promise<DatabaseClient> {
  if (dbInstance) return dbInstance;
  if (!initPromise) {
    initPromise = (async () => {
      const client = shouldUseExternalPostgres()
        ? await createPostgresClient()
        : await createPgliteClient();
      dbInstance = client;
      return client;
    })();
  }
  return initPromise;
}

export async function closeDb(): Promise<void> {
  if (dbInstance) {
    await dbInstance.close();
    dbInstance = null;
    initPromise = null;
  }
}

export function resetDbHandle(): void {
  dbInstance = null;
  initPromise = null;
}
