import { readFile } from 'node:fs/promises';

const DOCUMENT_TYPES = [
  { code: 'CC', name: 'Cédula de ciudadanía' },
  { code: 'CE', name: 'Cédula de extranjería' },
  { code: 'NIT', name: 'Número de identificación tributaria' },
  { code: 'TI', name: 'Tarjeta de identidad' },
  { code: 'PA', name: 'Pasaporte' },
  { code: 'RC', name: 'Registro civil' },
];

async function seedType(app, type, items) {
  const { rows } = await app.db.general.query('SELECT count(*)::int AS total FROM params WHERE type = $1', [type]);
  if (rows[0].total > 0) return 0;

  const client = await app.db.general.connect();
  try {
    await client.query('BEGIN');
    const batchSize = 500;
    for (let start = 0; start < items.length; start += batchSize) {
      const batch = items.slice(start, start + batchSize);
      const placeholders = [];
      const values = [];
      batch.forEach((item, index) => {
        const base = index * 6;
        placeholders.push(`($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, $${base + 6})`);
        values.push(
          type,
          item.name,
          item.name,
          item.code,
          item.code,
          item.parentCode ?? null
        );
      });
      await client.query(
        `INSERT INTO params (type, name, label, value, code, "parentCode")
         VALUES ${placeholders.join(', ')}`,
        values
      );
    }
    await client.query('COMMIT');
    return items.length;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

// Semilla idempotente de parámetros globales: tipos de documento, departamentos y municipios.
export async function seedGlobalParams(app) {
  const inserted = {};

  inserted.documentType = await seedType(app, 'documentType', DOCUMENT_TYPES);

  const divipola = JSON.parse(
    await readFile(new URL('./colombia-divipola.json', import.meta.url), 'utf8')
  );

  inserted.department = await seedType(
    app,
    'department',
    divipola.departments.map((department) => ({ code: department.code, name: department.name }))
  );

  inserted.municipality = await seedType(
    app,
    'municipality',
    divipola.municipalities.map((municipality) => ({
      code: municipality.code,
      name: municipality.name,
      parentCode: municipality.departmentCode,
    }))
  );

  return inserted;
}
