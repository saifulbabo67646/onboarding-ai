import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

export type Database = PostgresJsDatabase<typeof schema>;

/**
 * Connection settings for any Postgres URL, including hosted ones like Neon:
 * postgres.js does not support `channel_binding` (the login would hang until it times
 * out), and a PgBouncer pooler in transaction mode cannot keep prepared statements.
 */
export function connection(url: string): { url: string; prepare: boolean } {
  try {
    const u = new URL(url);
    u.searchParams.delete('channel_binding');
    return { url: u.toString(), prepare: !u.hostname.includes('-pooler') };
  } catch {
    return { url, prepare: true };
  }
}

export function createDb(url: string): { db: Database; close: () => Promise<void> } {
  const conn = connection(url);
  const client = postgres(conn.url, {
    max: Number(process.env.DATABASE_POOL_SIZE ?? 10),
    prepare: conn.prepare,
    onnotice: () => {},
  });
  return { db: drizzle(client, { schema }), close: () => client.end() };
}

// One pool per server process (and survives Next.js dev hot reloads).
const globalForDb = globalThis as unknown as { onboardDb?: Database };

export function getDb(): Database {
  if (!globalForDb.onboardDb) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error('DATABASE_URL is not set');
    globalForDb.onboardDb = createDb(url).db;
  }
  return globalForDb.onboardDb;
}
