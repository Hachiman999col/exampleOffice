import { companyMigrationsDir, runMigrations } from './migrations.js';
import { assertDatabaseName, quoteIdentifier } from '../shared/identifiers.js';

export async function createCompanyDatabase(app, dbName) {
  assertDatabaseName(dbName);
  await app.db.general.query(`CREATE DATABASE ${quoteIdentifier(dbName)}`);
}

export async function migrateCompanyDatabase(app, company) {
  const pool = await app.db.companyPool(company);
  await runMigrations(pool, companyMigrationsDir);
}

export async function dropCompanyDatabase(app, dbName) {
  assertDatabaseName(dbName);
  await app.db.general.query(`DROP DATABASE IF EXISTS ${quoteIdentifier(dbName)} WITH (FORCE)`);
}
