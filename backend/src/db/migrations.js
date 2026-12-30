import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const migrationsRoot = fileURLToPath(new URL('./migrations', import.meta.url));
export const generalMigrationsDir = path.join(migrationsRoot, 'general');
export const companyMigrationsDir = path.join(migrationsRoot, 'company');

// Clave fija para el bloqueo por base de datos durante las migraciones.
const MIGRATION_LOCK_ID = 745218301;

export async function runMigrations(pool, migrationsDir) {
  const client = await pool.connect();
  try {
    await client.query('SELECT pg_advisory_lock($1)', [MIGRATION_LOCK_ID]);
    await client.query(
      `CREATE TABLE IF NOT EXISTS "schemaMigrations" (
        name text PRIMARY KEY,
        "appliedAt" timestamptz NOT NULL DEFAULT now()
      )`
    );

    const files = (await readdir(migrationsDir)).filter((file) => file.endsWith('.sql')).sort();

    for (const file of files) {
      const alreadyApplied = await client.query('SELECT 1 FROM "schemaMigrations" WHERE name = $1', [file]);
      if (alreadyApplied.rowCount > 0) continue;

      const sql = await readFile(path.join(migrationsDir, file), 'utf8');
      try {
        await client.query('BEGIN');
        await client.query(sql);
        await client.query('INSERT INTO "schemaMigrations" (name) VALUES ($1)', [file]);
        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw new Error(`Migración fallida (${path.basename(path.dirname(migrationsDir))}/${file}): ${err.message}`, {
          cause: err,
        });
      }
    }
  } finally {
    await client.query('SELECT pg_advisory_unlock($1)', [MIGRATION_LOCK_ID]).catch(() => {});
    client.release();
  }
}
