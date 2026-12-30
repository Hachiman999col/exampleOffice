import { randomInt } from 'node:crypto';
import { config } from '../../config/index.js';
import { httpError } from '../../shared/errors.js';
import { hashPassword, verifyPassword } from '../../shared/passwords.js';
import { ROLES } from '../../shared/roles.js';
import { writeLog } from '../logs/logs.service.js';
import { findUserById } from '../users/users.service.js';
import { getFormTree } from '../forms/forms.service.js';

const INVITATION_COLUMNS =
  'id, "userId", "typeForm", "createdBy", active, "lastUpdate", "dateCreated"';

export const ANSWER_COLUMNS =
  '"invitationId", "values", "formStatus", "finishedAt", "lastUpdate", "dateCreated"';

export const ANALYSIS_COLUMNS =
  'id, "uuidInvitacion", status, "dateStart", "dateEnd", theme, observation, "paidTransport", "lastUpdate", "dateCreated"';

export function summarizeUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    lastName: user.lastName,
    email: user.email,
    typeDocument: user.typeDocument,
    document: user.document,
    active: user.active,
  };
}

export function invitationUrl(invitationId) {
  return `/form/${invitationId}`;
}

export function formatAnswers(row, invitationId) {
  if (!row) {
    return {
      invitationId,
      values: {},
      formStatus: 'draft',
      finishedAt: null,
      lastUpdate: null,
      dateCreated: null,
    };
  }
  return row;
}

async function findInvitationRow(pool, invitationId) {
  const { rows } = await pool.query(`SELECT ${INVITATION_COLUMNS} FROM invitations WHERE id = $1`, [
    invitationId,
  ]);
  return rows[0] ?? null;
}

export async function getDirectoryEntry(app, invitationId) {
  const { rows } = await app.db.general.query(
    'SELECT "invitationId", "companyId", "userId", "dateCreated" FROM "invitationDirectory" WHERE "invitationId" = $1',
    [invitationId]
  );
  return rows[0] ?? null;
}

export async function createOtp(app, pool, invitationId) {
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  const codeHash = await hashPassword(code);
  const expiresAt = new Date(Date.now() + config.otp.expiresMinutes * 60_000);

  // Solo el código más reciente queda vigente.
  await pool.query(
    'UPDATE "invitationOtp" SET "consumedAt" = now() WHERE "invitationId" = $1 AND "consumedAt" IS NULL',
    [invitationId]
  );
  await pool.query(
    'INSERT INTO "invitationOtp" ("invitationId", "codeHash", "expiresAt") VALUES ($1, $2, $3)',
    [invitationId, codeHash, expiresAt]
  );

  return { code, expiresAt };
}

export async function verifyInvitationOtp(app, pool, invitationId, code) {
  const { rows } = await pool.query(
    `SELECT id, "codeHash", "expiresAt", attempts
     FROM "invitationOtp"
     WHERE "invitationId" = $1 AND "consumedAt" IS NULL
     ORDER BY "dateCreated" DESC
     LIMIT 1`,
    [invitationId]
  );
  const otp = rows[0];
  if (!otp) {
    return { ok: false, statusCode: 401, message: 'No hay un código vigente. Solicita uno nuevo.' };
  }
  if (otp.attempts >= config.otp.maxAttempts) {
    return {
      ok: false,
      statusCode: 429,
      message: 'Se superó el máximo de intentos. Solicita un nuevo código.',
    };
  }
  if (new Date(otp.expiresAt).getTime() < Date.now()) {
    return { ok: false, statusCode: 401, message: 'El código OTP venció. Solicita uno nuevo.' };
  }

  const valid = await verifyPassword(code, otp.codeHash);
  if (!valid) {
    await pool.query('UPDATE "invitationOtp" SET attempts = attempts + 1 WHERE id = $1', [otp.id]);
    return { ok: false, statusCode: 401, message: 'Código OTP incorrecto.' };
  }

  const consumed = await pool.query(
    `UPDATE "invitationOtp" SET "consumedAt" = now(), attempts = attempts + 1
     WHERE id = $1 AND "consumedAt" IS NULL RETURNING id`,
    [otp.id]
  );
  if (consumed.rowCount === 0) {
    return { ok: false, statusCode: 401, message: 'El código OTP ya fue utilizado.' };
  }
  return { ok: true };
}

export async function createInvitation(app, company, data, actorId) {
  const invitee = await findUserById(app, data.userId);
  if (!invitee || !invitee.active) {
    throw httpError(400, 'El usuario indicado no existe o está inactivo.');
  }
  if (invitee.Rol !== ROLES.CLIENT) {
    throw httpError(400, 'La invitación debe dirigirse a un usuario con rol cliente.');
  }

  const membership = await app.db.general.query(
    'SELECT 1 FROM "userCompanies" WHERE "userId" = $1 AND "companyId" = $2',
    [invitee.id, company.id]
  );
  if (membership.rowCount === 0) {
    throw httpError(400, 'El cliente no pertenece a la empresa.');
  }

  const pool = await app.db.companyPool(company);
  const formRes = await pool.query('SELECT id, active FROM form WHERE id = $1', [data.typeForm]);
  const form = formRes.rows[0];
  if (!form) throw httpError(400, 'El formulario indicado no existe en la empresa.');
  if (!form.active) throw httpError(400, 'El formulario indicado no está activo.');

  const { rows } = await pool.query(
    `INSERT INTO invitations ("userId", "typeForm", "createdBy", active)
     VALUES ($1, $2, $3, true)
     RETURNING ${INVITATION_COLUMNS}`,
    [invitee.id, data.typeForm, actorId]
  );
  const invitation = rows[0];

  try {
    await app.db.general.query(
      'INSERT INTO "invitationDirectory" ("invitationId", "companyId", "userId") VALUES ($1, $2, $3)',
      [invitation.id, company.id, invitee.id]
    );
  } catch (err) {
    await pool.query('DELETE FROM invitations WHERE id = $1', [invitation.id]).catch(() => {});
    throw err;
  }

  const otp = await createOtp(app, pool, invitation.id);

  await writeLog(app, {
    companyId: company.id,
    userId: actorId,
    action: 'invitation.created',
    entity: 'invitation',
    entityId: invitation.id,
    detail: { userId: invitee.id, typeForm: data.typeForm },
  });

  return {
    ...invitation,
    url: invitationUrl(invitation.id),
    otp: otp.code,
    otpExpiresAt: otp.expiresAt,
  };
}

export async function resendInvitationOtp(app, company, invitationId, actorId) {
  const pool = await app.db.companyPool(company);
  const invitation = await findInvitationRow(pool, invitationId);
  if (!invitation) throw httpError(404, 'Invitación no encontrada.');
  if (!invitation.active) throw httpError(400, 'La invitación no está activa.');

  const otp = await createOtp(app, pool, invitationId);

  await writeLog(app, {
    companyId: company.id,
    userId: actorId,
    action: 'invitation.otpResent',
    entity: 'invitation',
    entityId: invitationId,
  });

  return {
    invitationId,
    url: invitationUrl(invitationId),
    otp: otp.code,
    expiresAt: otp.expiresAt,
  };
}

export async function listInvitations(app, company, currentUser, query) {
  const pool = await app.db.companyPool(company);
  const conditions = [];
  const params = [];

  let userIdFilter = query.userId;
  if (currentUser.Rol === ROLES.CLIENT) {
    userIdFilter = currentUser.id;
  }

  if (userIdFilter) {
    params.push(userIdFilter);
    conditions.push(`i."userId" = $${params.length}`);
  }
  if (query.typeForm) {
    params.push(query.typeForm);
    conditions.push(`i."typeForm" = $${params.length}`);
  }
  if (typeof query.active === 'boolean') {
    params.push(query.active);
    conditions.push(`i.active = $${params.length}`);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const limit = query.limit ?? 100;
  const offset = query.offset ?? 0;
  params.push(limit, offset);

  const { rows } = await pool.query(
    `SELECT i.id, i."userId", i."typeForm", i."createdBy", i.active, i."lastUpdate", i."dateCreated",
            fa."formStatus", a.status AS "analysisStatus"
     FROM invitations i
     LEFT JOIN "formAnswers" fa ON fa."invitationId" = i.id
     LEFT JOIN analysis a ON a."uuidInvitacion" = i.id
     ${where}
     ORDER BY i."dateCreated" DESC, i.id ASC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  const userIds = [...new Set(rows.map((row) => row.userId))];
  const usersById = new Map();
  if (userIds.length > 0) {
    const userRes = await app.db.general.query(
      'SELECT id, name, "lastName", email, "typeDocument", document, active FROM users WHERE id = ANY($1::uuid[])',
      [userIds]
    );
    for (const user of userRes.rows) usersById.set(user.id, summarizeUser(user));
  }

  return rows.map((row) => ({
    ...row,
    url: invitationUrl(row.id),
    user: usersById.get(row.userId) ?? null,
  }));
}

export async function getInvitationDetail(app, company, invitationId, currentUser) {
  const pool = await app.db.companyPool(company);
  const invitation = await findInvitationRow(pool, invitationId);
  if (!invitation) throw httpError(404, 'Invitación no encontrada.');

  if (currentUser.Rol === ROLES.CLIENT && invitation.userId !== currentUser.id) {
    throw httpError(403, 'No tienes acceso a esta invitación.');
  }

  const form = await getFormTree(pool, invitation.typeForm);
  const answersRes = await pool.query(
    `SELECT ${ANSWER_COLUMNS} FROM "formAnswers" WHERE "invitationId" = $1`,
    [invitationId]
  );
  const analysisRes = await pool.query(
    `SELECT ${ANALYSIS_COLUMNS} FROM analysis WHERE "uuidInvitacion" = $1`,
    [invitationId]
  );
  const assignedUser = await findUserById(app, invitation.userId);

  return {
    ...invitation,
    url: invitationUrl(invitation.id),
    user: summarizeUser(assignedUser),
    form,
    answers: formatAnswers(answersRes.rows[0], invitationId),
    analysis: analysisRes.rows[0] ?? null,
  };
}
