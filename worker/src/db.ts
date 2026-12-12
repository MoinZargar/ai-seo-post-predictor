import { Client } from 'pg';
import type { Env } from './env';

/** Open one pg client through Hyperdrive, run `fn`, always close. Hyperdrive pools the real connections. */
export async function withDb<T>(env: Env, fn: (db: Client) => Promise<T>): Promise<T> {
  const db = new Client({ connectionString: env.HYPERDRIVE.connectionString });
  await db.connect();
  try {
    return await fn(db);
  } finally {
    await db.end().catch(() => {});
  }
}

/** Run `fn` inside BEGIN/COMMIT; ROLLBACK on error. */
export async function tx<T>(db: Client, fn: () => Promise<T>): Promise<T> {
  await db.query('BEGIN');
  try {
    const out = await fn();
    await db.query('COMMIT');
    return out;
  } catch (e) {
    await db.query('ROLLBACK').catch(() => {});
    throw e;
  }
}
