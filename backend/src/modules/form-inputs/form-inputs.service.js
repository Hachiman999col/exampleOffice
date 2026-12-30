import { httpError } from '../../shared/errors.js';
import { buildUpdateAssignments } from '../../shared/sql.js';
import { FORM_INPUT_COLUMNS } from '../forms/forms.columns.js';

const FIELD_COLUMNS = {
  name: 'name',
  label: 'label',
  description: 'description',
  type: 'type',
  optionParam: '"optionParam"',
  active: 'active',
  requiered: 'requiered',
  hiddenValidationName: '"hiddenValidationName"',
  nameValidations: '"nameValidations"',
  sectionId: '"sectionId"',
  order: '"order"',
};

function handleWriteError(err) {
  if (err.code === '23514') {
    throw httpError(400, 'Los datos no cumplen las restricciones de la tabla.');
  }
  if (err.code === '23503') {
    throw httpError(400, 'La sección indicada no existe.');
  }
  throw err;
}

async function assertSectionExists(pool, sectionId) {
  const { rowCount } = await pool.query('SELECT 1 FROM "formSections" WHERE id = $1', [sectionId]);
  if (rowCount === 0) throw httpError(400, 'La sección indicada no existe.');
}

export async function listFormInputs(pool, { sectionId } = {}) {
  const params = [];
  let where = '';
  if (sectionId) {
    params.push(sectionId);
    where = 'WHERE "sectionId" = $1';
  }
  const { rows } = await pool.query(
    `SELECT ${FORM_INPUT_COLUMNS} FROM "formInputs" ${where}
     ORDER BY "order" ASC, "dateCreated" ASC, id ASC`,
    params
  );
  return rows;
}

export async function getFormInput(pool, id) {
  const { rows } = await pool.query(`SELECT ${FORM_INPUT_COLUMNS} FROM "formInputs" WHERE id = $1`, [id]);
  if (!rows[0]) throw httpError(404, 'Input de formulario no encontrado.');
  return rows[0];
}

export async function createFormInput(pool, data) {
  await assertSectionExists(pool, data.sectionId);
  try {
    const { rows } = await pool.query(
      `INSERT INTO "formInputs"
        (name, label, description, type, "optionParam", active, requiered, "hiddenValidationName", "nameValidations", "sectionId", "order")
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10, $11)
       RETURNING ${FORM_INPUT_COLUMNS}`,
      [
        data.name,
        data.label,
        data.description ?? null,
        data.type,
        data.optionParam ?? null,
        data.active ?? true,
        data.requiered ?? false,
        data.hiddenValidationName ?? null,
        JSON.stringify(data.nameValidations ?? []),
        data.sectionId,
        data.order ?? 0,
      ]
    );
    return rows[0];
  } catch (err) {
    handleWriteError(err);
  }
}

export async function updateFormInput(pool, id, data) {
  if (data.sectionId !== undefined) await assertSectionExists(pool, data.sectionId);

  const { sets, params } = buildUpdateAssignments(data, FIELD_COLUMNS, {
    jsonbFields: ['nameValidations'],
  });
  params.push(id);
  try {
    const { rows } = await pool.query(
      `UPDATE "formInputs" SET ${sets.join(', ')}, "lastUpdate" = now()
       WHERE id = $${params.length} RETURNING ${FORM_INPUT_COLUMNS}`,
      params
    );
    if (!rows[0]) throw httpError(404, 'Input de formulario no encontrado.');
    return rows[0];
  } catch (err) {
    if (err.statusCode) throw err;
    handleWriteError(err);
  }
}

export async function deleteFormInput(pool, id) {
  const { rowCount } = await pool.query('DELETE FROM "formInputs" WHERE id = $1', [id]);
  if (rowCount === 0) throw httpError(404, 'Input de formulario no encontrado.');
}
