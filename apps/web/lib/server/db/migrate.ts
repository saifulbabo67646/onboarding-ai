import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import path from 'path';
import postgres from 'postgres';
import { connection } from './client';

/** Applies pending SQL migrations from ./drizzle. Safe to run on every start. */
export async function runMigrations(
  // A direct (unpooled) connection when the host offers one, e.g. Neon on Vercel.
  url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL,
): Promise<void> {
  if (!url) throw new Error('DATABASE_URL is not set');
  const conn = connection(url);
  const client = postgres(conn.url, { max: 1, prepare: conn.prepare, onnotice: () => {} });
  try {
    await migrate(drizzle(client), { migrationsFolder: path.join(process.cwd(), 'drizzle') });
  } finally {
    await client.end();
  }
}
