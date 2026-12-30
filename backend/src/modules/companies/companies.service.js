import { httpError } from '../../shared/errors.js';
import {
  createCompanyDatabase,
  dropCompanyDatabase,
  migrateCompanyDatabase,
} from '../../db/company-database.js';
import { writeLog } from '../logs/logs.service.js';
import { COMPANY_COLUMNS } from './companies.columns.js';
import { seedExampleForms } from '../../db/seeds/example-forms.js';

const MAX_SLUG_LENGTH = 48;

function normalizeSlug(value) {
  return String(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .replace(/_+/g, '_');
}

function cleanOptionalText(value) {
  if (value === undefined || value === null) return null;
  const trimmed = String(value).trim();
  return trimmed === '' ? null : trimmed;
}

export async function listCompanies(app, { active, limit = 100, offset = 0 } = {}) {
  const conditions = [];
  const params = [];
  if (typeof active === 'boolean') {
    params.push(active);
    conditions.push(`active = $${params.length}`);
  }
  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  params.push(limit, offset);
  const { rows } = await app.db.general.query(
    `SELECT ${COMPANY_COLUMNS} FROM companies ${where} ORDER BY name ASC LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );
  return rows;
}

export async function getCompanyById(app, id) {
  const { rows } = await app.db.general.query(`SELECT ${COMPANY_COLUMNS} FROM companies WHERE id = $1`, [id]);
  if (!rows[0]) throw httpError(404, 'Empresa no encontrada.');
  return rows[0];
}

export async function createCompany(app, { name, slug, legalName, nit }, actorId = null) {
  const trimmedName = name.trim();
  if (!trimmedName) throw httpError(400, 'El nombre de la empresa es obligatorio.');

  const normalizedSlug = normalizeSlug(slug ?? trimmedName);
  if (!normalizedSlug) throw httpError(400, 'El identificador de la empresa no es válido.');
  if (normalizedSlug.length > MAX_SLUG_LENGTH) {
    throw httpError(400, `El identificador de la empresa es demasiado largo (máximo ${MAX_SLUG_LENGTH} caracteres).`);
  }

  const dbName = `empresa_${normalizedSlug}`;

  let company;
  try {
    const { rows } = await app.db.general.query(
      `INSERT INTO companies (name, slug, "dbName", "legalName", nit)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING ${COMPANY_COLUMNS}`,
      [trimmedName, normalizedSlug, dbName, cleanOptionalText(legalName), cleanOptionalText(nit)]
    );
    company = rows[0];
  } catch (err) {
    if (err.code === '23505') throw httpError(409, 'Ya existe una empresa con ese nombre o identificador.');
    throw err;
  }

  let databaseCreated = false;
  try {
    await createCompanyDatabase(app, dbName);
    databaseCreated = true;
    await migrateCompanyDatabase(app, company);
    await seedExampleForms(app, company, actorId);
  } catch (err) {
    app.log.error({ err, companyId: company.id, dbName }, 'No se pudo crear la base de datos de la empresa');
    await app.db.removeCompanyPool(company.id).catch(() => {});
    await app.db.general.query('DELETE FROM companies WHERE id = $1', [company.id]).catch(() => {});
    if (databaseCreated) await dropCompanyDatabase(app, dbName).catch(() => {});
    throw httpError(500, 'No se pudo crear la base de datos de la empresa.');
  }

  await writeLog(app, {
    companyId: company.id,
    userId: actorId,
    action: 'company.created',
    entity: 'company',
    entityId: company.id,
    detail: { name: company.name, slug: company.slug },
  });

  return company;
}

export async function updateCompany(app, id, data, actorId = null) {
  const existing = await getCompanyById(app, id);

  const sets = [];
  const params = [];

  if (data.name !== undefined) {
    const trimmedName = data.name.trim();
    if (!trimmedName) throw httpError(400, 'El nombre de la empresa es obligatorio.');
    params.push(trimmedName);
    sets.push(`name = $${params.length}`);
  }

  if (data.legalName !== undefined) {
    params.push(cleanOptionalText(data.legalName));
    sets.push(`"legalName" = $${params.length}`);
  }

  if (data.nit !== undefined) {
    params.push(cleanOptionalText(data.nit));
    sets.push(`nit = $${params.length}`);
  }

  if (data.active !== undefined) {
    params.push(data.active);
    sets.push(`active = $${params.length}`);
  }

  if (data.mainResponsible !== undefined) {
    if (data.mainResponsible !== null) {
      const { rowCount } = await app.db.general.query(
        `SELECT 1 FROM "userCompanies" WHERE "userId" = $1 AND "companyId" = $2`,
        [data.mainResponsible, id]
      );
      if (rowCount === 0) {
        throw httpError(400, 'El responsable principal debe ser un usuario de la empresa.');
      }
    }
    params.push(data.mainResponsible);
    sets.push(`"mainResponsible" = $${params.length}`);
  }

  if (data.logoFileId !== undefined) {
    if (data.logoFileId !== null) {
      const pool = await app.db.companyPool(existing);
      const { rowCount } = await pool.query('SELECT 1 FROM files WHERE id = $1', [data.logoFileId]);
      if (rowCount === 0) {
        throw httpError(400, 'El archivo del logo no existe en la empresa.');
      }
    }
    params.push(data.logoFileId);
    sets.push(`"logoFileId" = $${params.length}`);
  }

  if (sets.length === 0) throw httpError(400, 'No hay campos para actualizar.');

  params.push(id);
  const { rows } = await app.db.general.query(
    `UPDATE companies SET ${sets.join(', ')}, "lastUpdate" = now()
     WHERE id = $${params.length}
     RETURNING ${COMPANY_COLUMNS}`,
    params
  );
  if (!rows[0]) throw httpError(404, 'Empresa no encontrada.');

  await writeLog(app, {
    companyId: id,
    userId: actorId,
    action: 'company.updated',
    entity: 'company',
    entityId: id,
    detail: { fields: Object.keys(data) },
  });

  return rows[0];
}
