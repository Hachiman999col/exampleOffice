import { httpError } from '../../shared/errors.js';
import { buildUpdateAssignments } from '../../shared/sql.js';
import { FORM_SECTION_COLUMNS } from '../forms/forms.columns.js';

const FIELD_COLUMNS = {
  name: 'name',
  logName: '"logName"',
  codeSection: '"codeSection"',
  description: 'description',
  formId: '"formId"',
  order: '"order"',
  active: 'active',
};

function handleWriteError(err) {
  if (err.code === '23514') {
    throw httpError(400, 'Los datos no cumplen las restricciones de la sección.');
  }
  if (err.code === '23503') {
    throw httpError(400, 'El formulario indicado no existe.');
  }
  throw err;
}

async function assertFormExists(pool, formId) {
  const { rowCount } = await pool.query('SELECT 1 FROM form WHERE id = $1', [formId]);
  if (rowCount === 0) throw httpError(400, 'El formulario indicado no existe.');
}

export async function listFormSections(pool, { formId } = {}) {
  const params = [];
  let where = '';
  if (formId) {
    params.push(formId);
    where = 'WHERE "formId" = $1';
  }
  const { rows } = await pool.query(
    `SELECT ${FORM_SECTION_COLUMNS} FROM "formSections" ${where}
     ORDER BY "order" ASC, "dateCreated" ASC, id ASC`,
    params
  );
  return rows;
}

export async function getFormSection(pool, id) {
  const { rows } = await pool.query(`SELECT ${FORM_SECTION_COLUMNS} FROM "formSections" WHERE id = $1`, [id]);
  if (!rows[0]) throw httpError(404, 'Sección de formulario no encontrada.');
  return rows[0];
}

export async function createFormSection(pool, data) {
  await assertFormExists(pool, data.formId);
  try {
    const { rows } = await pool.query(
      `INSERT INTO "formSections" (name, "logName", "codeSection", description, "formId", "order", active)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING ${FORM_SECTION_COLUMNS}`,
      [
        data.name,
        data.logName,
        data.codeSection,
        data.description ?? null,
        data.formId,
        data.order ?? 0,
        data.active ?? true,
      ]
    );
    return rows[0];
  } catch (err) {
    handleWriteError(err);
  }
}

export async function updateFormSection(pool, id, data) {
  if (data.formId !== undefined) await assertFormExists(pool, data.formId);

  const { sets, params } = buildUpdateAssignments(data, FIELD_COLUMNS);
  params.push(id);
  try {
    const { rows } = await pool.query(
      `UPDATE "formSections" SET ${sets.join(', ')}, "lastUpdate" = now()
       WHERE id = $${params.length} RETURNING ${FORM_SECTION_COLUMNS}`,
      params
    );
    if (!rows[0]) throw httpError(404, 'Sección de formulario no encontrada.');
    return rows[0];
  } catch (err) {
    if (err.statusCode) throw err;
    handleWriteError(err);
  }
}

export async function deleteFormSection(pool, id) {
  const { rowCount } = await pool.query('DELETE FROM "formSections" WHERE id = $1', [id]);
  if (rowCount === 0) throw httpError(404, 'Sección de formulario no encontrada.');
}
