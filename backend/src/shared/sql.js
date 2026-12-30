import { httpError } from './errors.js';

// Arma las asignaciones de un UPDATE dinámico con columnas conocidas.
export function buildUpdateAssignments(data, columns, { jsonbFields = [] } = {}) {
  const sets = [];
  const params = [];

  for (const [key, column] of Object.entries(columns)) {
    if (data[key] === undefined) continue;
    if (jsonbFields.includes(key)) {
      params.push(JSON.stringify(data[key]));
      sets.push(`${column} = $${params.length}::jsonb`);
    } else {
      params.push(data[key]);
      sets.push(`${column} = $${params.length}`);
    }
  }

  if (sets.length === 0) throw httpError(400, 'No hay campos para actualizar.');
  return { sets, params };
}
