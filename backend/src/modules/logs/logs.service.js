import { httpError } from '../../shared/errors.js';

const LOG_COLUMNS =
  'id, "companyId", "userId", action, entity, "entityId", detail, "dateCreated"';

// Registra un evento. Un fallo en la bitácora no debe interrumpir la operación principal.
export async function writeLog(app, { companyId = null, userId = null, action, entity, entityId = null, detail = {} }) {
  try {
    await app.db.general.query(
      `INSERT INTO logs ("companyId", "userId", action, entity, "entityId", detail)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb)`,
      [companyId, userId, action, entity, entityId, JSON.stringify(detail)]
    );
  } catch (err) {
    app.log.error({ err, action, entity }, 'No se pudo registrar el evento en logs');
  }
}

export async function listLogs(app, { companyId, userId, action, entity, from, to, limit = 100, offset = 0 }) {
  const conditions = [];
  const params = [];

  if (companyId) {
    params.push(companyId);
    conditions.push(`"companyId" = $${params.length}`);
  }
  if (userId) {
    params.push(userId);
    conditions.push(`"userId" = $${params.length}`);
  }
  if (action) {
    params.push(action);
    conditions.push(`action = $${params.length}`);
  }
  if (entity) {
    params.push(entity);
    conditions.push(`entity = $${params.length}`);
  }
  if (from) {
    params.push(from);
    conditions.push(`"dateCreated" >= $${params.length}::timestamptz`);
  }
  if (to) {
    params.push(to);
    conditions.push(`"dateCreated" <= $${params.length}::timestamptz`);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  params.push(limit, offset);

  const { rows } = await app.db.general.query(
    `SELECT ${LOG_COLUMNS} FROM logs ${where}
     ORDER BY "dateCreated" DESC, id ASC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );
  return rows;
}

export async function getLog(app, id) {
  const { rows } = await app.db.general.query(`SELECT ${LOG_COLUMNS} FROM logs WHERE id = $1`, [id]);
  if (!rows[0]) throw httpError(404, 'Registro de bitácora no encontrado.');
  return rows[0];
}
