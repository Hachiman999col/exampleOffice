import { httpError } from '../../shared/errors.js';
import { buildUpdateAssignments } from '../../shared/sql.js';
import { writeLog } from '../logs/logs.service.js';

const LEGAL_INFO_COLUMNS =
  'id, name, title, content, links, file, active, "lastUpdate", "dateCreated"';

const FIELD_COLUMNS = {
  name: 'name',
  title: 'title',
  content: 'content',
  links: 'links',
  file: 'file',
  active: 'active',
};

async function validateFile(pool, fileId) {
  if (!fileId) return;
  const { rowCount } = await pool.query('SELECT 1 FROM files WHERE id = $1', [fileId]);
  if (rowCount === 0) throw httpError(400, 'El archivo indicado no existe en la empresa.');
}

export async function listLegalInfo(pool, { active } = {}) {
  const params = [];
  let where = '';
  if (typeof active === 'boolean') {
    params.push(active);
    where = `WHERE active = $${params.length}`;
  }
  const { rows } = await pool.query(
    `SELECT ${LEGAL_INFO_COLUMNS} FROM "legalInfo" ${where} ORDER BY "dateCreated" DESC, id ASC`,
    params
  );
  return rows;
}

export async function getLegalInfo(pool, id) {
  const { rows } = await pool.query(`SELECT ${LEGAL_INFO_COLUMNS} FROM "legalInfo" WHERE id = $1`, [id]);
  if (!rows[0]) throw httpError(404, 'Información legal no encontrada.');
  return rows[0];
}

export async function createLegalInfo(app, pool, data, { actorId = null, companyId = null } = {}) {
  await validateFile(pool, data.file);

  const { rows } = await pool.query(
    `INSERT INTO "legalInfo" (name, title, content, links, file, active)
     VALUES ($1, $2, $3, $4::jsonb, $5, $6)
     RETURNING ${LEGAL_INFO_COLUMNS}`,
    [
      data.name,
      data.title,
      data.content,
      JSON.stringify(data.links ?? []),
      data.file ?? null,
      data.active ?? true,
    ]
  );
  const item = rows[0];

  await writeLog(app, {
    companyId,
    userId: actorId,
    action: 'legalInfo.created',
    entity: 'legalInfo',
    entityId: item.id,
    detail: { name: item.name, title: item.title },
  });

  return item;
}

export async function updateLegalInfo(app, pool, id, data, { actorId = null, companyId = null } = {}) {
  await getLegalInfo(pool, id);
  if (data.file !== undefined) await validateFile(pool, data.file);

  const { sets, params } = buildUpdateAssignments(data, FIELD_COLUMNS, {
    jsonbFields: ['links'],
  });
  params.push(id);
  const { rows } = await pool.query(
    `UPDATE "legalInfo" SET ${sets.join(', ')}, "lastUpdate" = now()
     WHERE id = $${params.length} RETURNING ${LEGAL_INFO_COLUMNS}`,
    params
  );

  await writeLog(app, {
    companyId,
    userId: actorId,
    action: 'legalInfo.updated',
    entity: 'legalInfo',
    entityId: id,
    detail: { fields: Object.keys(data) },
  });

  return rows[0];
}

export async function deleteLegalInfo(app, pool, id, { actorId = null, companyId = null } = {}) {
  const { rowCount } = await pool.query('DELETE FROM "legalInfo" WHERE id = $1', [id]);
  if (rowCount === 0) throw httpError(404, 'Información legal no encontrada.');

  await writeLog(app, {
    companyId,
    userId: actorId,
    action: 'legalInfo.deleted',
    entity: 'legalInfo',
    entityId: id,
  });
}
