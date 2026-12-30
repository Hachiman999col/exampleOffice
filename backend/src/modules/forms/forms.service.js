import { httpError } from '../../shared/errors.js';
import { FORM_PARAM_COLUMNS } from '../form-params/form-params.service.js';
import { FORM_SECTION_COLUMNS, FORM_INPUT_COLUMNS } from './forms.columns.js';

export async function listForms(pool) {
  const { rows } = await pool.query(
    `SELECT ${FORM_PARAM_COLUMNS} FROM form ORDER BY "dateCreated" DESC, id ASC`
  );
  return rows;
}

export async function getFormTree(pool, id) {
  const { rows } = await pool.query(`SELECT ${FORM_PARAM_COLUMNS} FROM form WHERE id = $1`, [id]);
  const form = rows[0];
  if (!form) throw httpError(404, 'Formulario no encontrado.');

  const sectionsRes = await pool.query(
    `SELECT ${FORM_SECTION_COLUMNS} FROM "formSections"
     WHERE "formId" = $1
     ORDER BY "order" ASC, "dateCreated" ASC, id ASC`,
    [id]
  );
  const sections = sectionsRes.rows;
  if (sections.length === 0) return { ...form, sections: [] };

  const inputsRes = await pool.query(
    `SELECT ${FORM_INPUT_COLUMNS} FROM "formInputs"
     WHERE "sectionId" = ANY($1::uuid[])
     ORDER BY "order" ASC, "dateCreated" ASC, id ASC`,
    [sections.map((section) => section.id)]
  );

  const inputsBySection = new Map(sections.map((section) => [section.id, []]));
  for (const input of inputsRes.rows) {
    inputsBySection.get(input.sectionId)?.push(input);
  }

  return {
    ...form,
    sections: sections.map((section) => ({
      ...section,
      inputs: inputsBySection.get(section.id) ?? [],
    })),
  };
}
