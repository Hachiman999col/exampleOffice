import { companyMigrationsDir, generalMigrationsDir, runMigrations } from './migrations.js';
import { ensureFilesDirectories } from '../modules/files/files.service.js';
import { seedGlobalParams } from './seeds/global-params.js';
import { seedExampleForms } from './seeds/example-forms.js';

export async function bootstrapDatabase(app) {
  await ensureFilesDirectories();
  await runMigrations(app.db.general, generalMigrationsDir);
  await seedGlobalParams(app);

  const { rows: companies } = await app.db.general.query(
    'SELECT id, name, "dbName", "mainResponsible" FROM companies'
  );

  for (const company of companies) {
    try {
      const pool = await app.db.companyPool(company);
      await runMigrations(pool, companyMigrationsDir);
      await seedExampleForms(app, company);
    } catch (err) {
      // Una empresa caída no debe impedir que arranque el resto del sistema.
      app.log.error({ err, companyId: company.id }, 'No se pudieron aplicar las migraciones de la empresa');
    }
  }
}
