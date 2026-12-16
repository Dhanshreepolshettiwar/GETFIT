import fs from 'node:fs';
import { Pool, PoolClient, QueryResult, QueryResultRow } from 'pg';
import { env } from '../config/env';

export interface DbClient {
  query<T extends QueryResultRow = any>(
    text: string,
    params?: unknown[]
  ): Promise<QueryResult<T>>;
}

let pgPool: Pool | null = null;
let pgliteInstance: any | null = null;
let pgliteInitPromise: Promise<any> | null = null;
let pgliteMutex: Promise<void> = Promise.resolve();

function isPgMode(): boolean {
  return Boolean(env.databaseUrl);
}

function getPgPool(): Pool {
  if (!pgPool) {
    pgPool = new Pool({
      connectionString: env.databaseUrl,
      ssl: env.databaseSsl ? { rejectUnauthorized: false } : undefined,
      max: 10,
    });
  }
  return pgPool;
}

async function getPglite(): Promise<any> {
  if (env.isProduction && !env.databaseUrl) {
    throw new Error(
      'DATABASE_URL is required in production. Connect a PostgreSQL database (e.g. Render PostgreSQL).'
    );
  }
  if (pgliteInstance) {
    return pgliteInstance;
  }
  if (!pgliteInitPromise) {
    pgliteInitPromise = (async () => {
      fs.mkdirSync(env.pgliteDir, { recursive: true });
      const { PGlite } = await import('@electric-sql/pglite');
      pgliteInstance = new PGlite(env.pgliteDir);
      await pgliteInstance.waitReady;
      return pgliteInstance;
    })();
  }
  return pgliteInitPromise;
}

function withPgliteLock<T>(fn: () => Promise<T>): Promise<T> {
  const run = pgliteMutex.then(fn, fn);
  pgliteMutex = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

export async function query<T extends QueryResultRow = any>(
  text: string,
  params: unknown[] = []
): Promise<QueryResult<T>> {
  if (isPgMode()) {
    return getPgPool().query<T>(text, params);
  }
  const pg = await getPglite();
  return withPgliteLock(async () => {
    const res = await pg.query(text, params);
    return {
      rows: res.rows as T[],
      rowCount: res.affectedRows ?? res.rows.length,
      command: '',
      oid: 0,
      fields: res.fields ?? [],
    } as QueryResult<T>;
  });
}

export async function execSql(sql: string): Promise<void> {
  if (isPgMode()) {
    await getPgPool().query(sql);
    return;
  }
  const pg = await getPglite();
  await withPgliteLock(async () => {
    await pg.exec(sql);
  });
}

export async function withTransaction<T>(
  fn: (client: DbClient) => Promise<T>
): Promise<T> {
  if (isPgMode()) {
    const client: PoolClient = await getPgPool().connect();
    try {
      await client.query('BEGIN');
      const result = await fn(client);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  const pg = await getPglite();
  return withPgliteLock(async () => {
    await pg.exec('BEGIN');
    const txClient: DbClient = {
      async query<R extends QueryResultRow = any>(
        text: string,
        params: unknown[] = []
      ): Promise<QueryResult<R>> {
        const res = await pg.query(text, params);
        return {
          rows: res.rows as R[],
          rowCount: res.affectedRows ?? res.rows.length,
          command: '',
          oid: 0,
          fields: res.fields ?? [],
        } as QueryResult<R>;
      },
    };
    try {
      const result = await fn(txClient);
      await pg.exec('COMMIT');
      return result;
    } catch (err) {
      await pg.exec('ROLLBACK');
      throw err;
    }
  });
}

export async function checkDbHealth(): Promise<{
  ok: boolean;
  engine: 'postgresql' | 'pglite';
}> {
  await query('SELECT 1 AS ok');
  return {
    ok: true,
    engine: isPgMode() ? 'postgresql' : 'pglite',
  };
}

export async function closeDb(): Promise<void> {
  if (pgPool) {
    await pgPool.end();
    pgPool = null;
  }
  if (pgliteInstance) {
    await pgliteInstance.close();
    pgliteInstance = null;
    pgliteInitPromise = null;
  }
}
