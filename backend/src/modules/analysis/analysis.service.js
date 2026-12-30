import { httpError } from '../../shared/errors.js';
import { writeLog } from '../logs/logs.service.js';
import { ANALYSIS_COLUMNS, invitationUrl } from '../invitations/invitations.service.js';

const ANALYSIS_SELECT = `
  SELECT a.id, a."uuidInvitacion", a.status, a."dateStart", a."dateEnd",
         a.theme, a.observation, a."paidTransport", a."lastUpdate", a."dateCreated",
         i."userId", i."typeForm", i.active AS "invitationActive", fa."formStatus"
  FROM analysis a
  JOIN invitations i ON i.id = a."uuidInvitacion"
  LEFT JOIN "formAnswers" fa ON fa."invitationId" = i.id
`;

function withMeta(row) {
  if (!row) return row;
  return { ...row, url: invitationUrl(row.uuidInvitacion) };
}

export async function listAnalysis(pool, { status, uuidInvitacion, paidTransport, limit = 100, offset = 0 } = {}) {
  const conditions = [];
  const params = [];

  if (status) {
    params.push(status);
    conditions.push(`a.status = $${params.length}`);
  }
  if (uuidInvitacion) {
    params.push(uuidInvitacion);
    conditions.push(`a."uuidInvitacion" = $${params.length}`);
  }
  if (typeof paidTransport === 'boolean') {
    params.push(paidTransport);
    conditions.push(`a."paidTransport" = $${params.length}`);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  params.push(limit, offset);

  const { rows } = await pool.query(
    `${ANALYSIS_SELECT}
     ${where}
     ORDER BY a."dateCreated" DESC, a.id ASC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );
  return rows.map(withMeta);
}

export async function getAnalysis(pool, id) {
  const { rows } = await pool.query(`${ANALYSIS_SELECT} WHERE a.id = $1`, [id]);
  if (!rows[0]) throw httpError(404, 'Análisis no encontrado.');
  return withMeta(rows[0]);
}

export async function getAnalysisByInvitation(pool, invitationId) {
  const { rows } = await pool.query(`${ANALYSIS_SELECT} WHERE a."uuidInvitacion" = $1`, [
    invitationId,
  ]);
  if (!rows[0]) throw httpError(404, 'Análisis no encontrado para la invitación.');
  return withMeta(rows[0]);
}

export async function updateAnalysis(app, pool, id, data, { actorId = null, companyId = null } = {}) {
  const existingRes = await pool.query(
    `SELECT ${ANALYSIS_COLUMNS} FROM analysis WHERE id = $1`,
    [id]
  );
  const existing = existingRes.rows[0];
  if (!existing) throw httpError(404, 'Análisis no encontrado.');

  const sets = [];
  const params = [];

  if (data.theme !== undefined) {
    params.push(data.theme);
    sets.push(`theme = $${params.length}`);
  }
  if (data.observation !== undefined) {
    params.push(data.observation);
    sets.push(`observation = $${params.length}`);
  }
  if (data.paidTransport !== undefined) {
    params.push(data.paidTransport);
    sets.push(`"paidTransport" = $${params.length}`);
  }

  const nextStatus = data.status ?? existing.status;
  if (data.status !== undefined) {
    if (nextStatus === 'finish' && existing.status !== 'finish') {
      const formRes = await pool.query(
        `SELECT "formStatus" FROM "formAnswers" WHERE "invitationId" = $1`,
        [existing.uuidInvitacion]
      );
      if (formRes.rows[0]?.formStatus !== 'finish') {
        throw httpError(409, 'No se puede cerrar el análisis si el formulario no está finalizado.');
      }
      params.push(nextStatus);
      sets.push(`status = $${params.length}`);
      sets.push(`"dateEnd" = now()`);
    } else if (nextStatus !== 'finish' && existing.status === 'finish') {
      params.push(nextStatus);
      sets.push(`status = $${params.length}`);
      sets.push(`"dateEnd" = NULL`);
    } else {
      params.push(nextStatus);
      sets.push(`status = $${params.length}`);
    }
  }

  if (sets.length === 0) throw httpError(400, 'No hay campos para actualizar.');

  params.push(id);
  const { rows } = await pool.query(
    `UPDATE analysis SET ${sets.join(', ')}, "lastUpdate" = now()
     WHERE id = $${params.length}
     RETURNING ${ANALYSIS_COLUMNS}`,
    params
  );
  const updated = rows[0];
  const finishedNow = data.status === 'finish' && existing.status !== 'finish';

  await writeLog(app, {
    companyId,
    userId: actorId,
    action: finishedNow ? 'analysis.finished' : 'analysis.updated',
    entity: 'analysis',
    entityId: id,
    detail: {
      uuidInvitacion: updated.uuidInvitacion,
      status: updated.status,
      fields: Object.keys(data),
    },
  });

  return updated;
}
