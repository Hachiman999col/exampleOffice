import { httpError } from '../../shared/errors.js';
import { buildUpdateAssignments } from '../../shared/sql.js';
import { writeLog } from '../logs/logs.service.js';

const COMPANY_PARAM_COLUMNS =
  'id, type, name, label, value, code, "parentCode", "globalParamId", active, "lastUpdate", "dateCreated"';

const FIELD_COLUMNS = {
  type: 'type',
  name: 'name',
  label: 'label',
  value: 'value',
  code: 'code',
  parentCode: '"parentCode"',
  globalParamId: '"globalParamId"',
  active: 'active',
};

async function validateGlobalParam(app, globalParamId) {
  const { rows } = await app.db.general.query('SELECT id, type FROM params WHERE id = $1', [globalParamId]);
  if (!rows[0]) throw httpError(400, 'El parámetro global indicado no existe.');
  return rows[0];
}

export async function listCompanyParams(pool, { type } = {}) {
  const params = [];
  let where = '';
  if (type) {
    params.push(type);
    where = `WHERE type = $1`;
  }
  const { rows } = await pool.query(
    `SELECT ${COMPANY_PARAM_COLUMNS} FROM "companyParams" ${where}
     ORDER BY type ASC, code ASC NULLS LAST, name ASC`,
    params
  );
  return rows;
}

export async function getCompanyParam(pool, id) {
  const { rows } = await pool.query(`SELECT ${COMPANY_PARAM_COLUMNS} FROM "companyParams" WHERE id = $1`, [id]);
  if (!rows[0]) throw httpError(404, 'Parámetro de la empresa no encontrado.');
  return rows[0];
}

export async function createCompanyParam(app, pool, data, { actorId = null, companyId = null } = {}) {
  if (data.globalParamId) {
    const global = await validateGlobalParam(app, data.globalParamId);
    if (global.type !== data.type) {
      throw httpError(400, 'El tipo del parámetro no coincide con el parámetro global.');
    }
  }

  const { rows } = await pool.query(
    `INSERT INTO "companyParams" (type, name, label, value, code, "parentCode", "globalParamId", active)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING ${COMPANY_PARAM_COLUMNS}`,
    [
      data.type,
      data.name,
      data.label ?? null,
      data.value ?? null,
      data.code ?? null,
      data.parentCode ?? null,
      data.globalParamId ?? null,
      data.active ?? true,
    ]
  );
  const item = rows[0];

  await writeLog(app, {
    companyId,
    userId: actorId,
    action: 'companyParam.created',
    entity: 'companyParam',
    entityId: item.id,
    detail: { type: item.type, name: item.name },
  });

  return item;
}

export async function updateCompanyParam(app, pool, id, data, { actorId = null, companyId = null } = {}) {
  const existing = await getCompanyParam(pool, id);
  const nextType = data.type ?? existing.type;
  const nextGlobalId = data.globalParamId !== undefined ? data.globalParamId : existing.globalParamId;

  if (nextGlobalId) {
    const global = await validateGlobalParam(app, nextGlobalId);
    if (global.type !== nextType) {
      throw httpError(400, 'El tipo del parámetro no coincide con el parámetro global.');
    }
  }

  const { sets, params } = buildUpdateAssignments(data, FIELD_COLUMNS);
  params.push(id);
  const { rows } = await pool.query(
    `UPDATE "companyParams" SET ${sets.join(', ')}, "lastUpdate" = now()
     WHERE id = $${params.length} RETURNING ${COMPANY_PARAM_COLUMNS}`,
    params
  );

  await writeLog(app, {
    companyId,
    userId: actorId,
    action: 'companyParam.updated',
    entity: 'companyParam',
    entityId: id,
    detail: { fields: Object.keys(data) },
  });

  return rows[0];
}

export async function deleteCompanyParam(app, pool, id, { actorId = null, companyId = null } = {}) {
  const { rowCount } = await pool.query('DELETE FROM "companyParams" WHERE id = $1', [id]);
  if (rowCount === 0) throw httpError(404, 'Parámetro de la empresa no encontrado.');

  await writeLog(app, {
    companyId,
    userId: actorId,
    action: 'companyParam.deleted',
    entity: 'companyParam',
    entityId: id,
  });
}

function toEffective(row, source, globalParamId = null) {
  return {
    id: row.id,
    globalParamId,
    source,
    type: row.type,
    name: row.name,
    label: row.label,
    value: row.value,
    code: row.code,
    parentCode: row.parentCode,
    active: true,
  };
}

// Lista efectiva: parámetros globales activos + overrides/adicionales de la empresa.
export async function effectiveParams(app, pool, { type, parentCode } = {}) {
  const globalValues = [];
  let globalWhere = 'WHERE active = true';
  if (type) {
    globalValues.push(type);
    globalWhere += ` AND type = $${globalValues.length}`;
  }
  const { rows: globalParams } = await app.db.general.query(
    `SELECT id, type, name, label, value, code, "parentCode"
     FROM params ${globalWhere}
     ORDER BY type ASC, code ASC NULLS LAST, name ASC`,
    globalValues
  );

  const { rows: companyRows } = await pool.query(
    `SELECT id, type, name, label, value, code, "parentCode", "globalParamId", active
     FROM "companyParams"`
  );

  const overrides = new Map();
  for (const row of companyRows) {
    if (row.globalParamId) overrides.set(row.globalParamId, row);
  }

  const result = [];
  for (const global of globalParams) {
    const override = overrides.get(global.id);
    if (override) {
      if (override.active) result.push(toEffective(override, 'company', global.id));
      continue;
    }
    result.push(toEffective(global, 'global'));
  }

  for (const row of companyRows) {
    if (row.globalParamId || !row.active) continue;
    if (type && row.type !== type) continue;
    result.push(toEffective(row, 'company'));
  }

  const filtered = parentCode ? result.filter((item) => item.parentCode === parentCode) : result;
  filtered.sort((a, b) => {
    if (a.type !== b.type) return a.type.localeCompare(b.type);
    return String(a.code ?? '').localeCompare(String(b.code ?? '')) || a.name.localeCompare(b.name);
  });
  return filtered;
}
