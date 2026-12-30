import { httpError } from '../../shared/errors.js';
import { buildUpdateAssignments } from '../../shared/sql.js';

export const FORM_PARAM_COLUMNS =
  'id, name, "logName", "userId", "lastUpdate", active, "expirationDate", status, "dateCreated"';

const FIELD_COLUMNS = {
  name: 'name',
  logName: '"logName"',
  userId: '"userId"',
  active: 'active',
  expirationDate: '"expirationDate"',
  status: 'status',
};

function handleWriteError(err) {
  if (err.code === '23514') {
    throw httpError(400, 'Los datos no cumplen las restricciones de la tabla.');
  }
  throw err;
}

export async function listFormParams(pool) {
  const { rows } = await pool.query(
    `SELECT ${FORM_PARAM_COLUMNS} FROM form ORDER BY "dateCreated" DESC, id ASC`
  );
  return rows;
}

export async function getFormParam(pool, id) {
  const { rows } = await pool.query(`SELECT ${FORM_PARAM_COLUMNS} FROM form WHERE id = $1`, [id]);
  if (!rows[0]) throw httpError(404, 'Parámetro de formulario no encontrado.');
  return rows[0];
}

export async function createFormParam(pool, data) {
  try {
    const { rows } = await pool.query(
      `INSERT INTO form (name, "logName", "userId", active, "expirationDate", status)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING ${FORM_PARAM_COLUMNS}`,
      [
        data.name,
        data.logName,
        data.userId,
        data.active ?? true,
        data.expirationDate ?? null,
        data.status ?? 'active',
      ]
    );
    return rows[0];
  } catch (err) {
    handleWriteError(err);
  }
}

export async function updateFormParam(pool, id, data) {
  const { sets, params } = buildUpdateAssignments(data, FIELD_COLUMNS);
  params.push(id);
  try {
    const { rows } = await pool.query(
      `UPDATE form SET ${sets.join(', ')}, "lastUpdate" = now()
       WHERE id = $${params.length} RETURNING ${FORM_PARAM_COLUMNS}`,
      params
    );
    if (!rows[0]) throw httpError(404, 'Parámetro de formulario no encontrado.');
    return rows[0];
  } catch (err) {
    if (err.statusCode) throw err;
    handleWriteError(err);
  }
}

export async function deleteFormParam(pool, id) {
  const { rowCount } = await pool.query('DELETE FROM form WHERE id = $1', [id]);
  if (rowCount === 0) throw httpError(404, 'Parámetro de formulario no encontrado.');
}
