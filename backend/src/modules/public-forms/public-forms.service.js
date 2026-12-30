import { config } from '../../config/index.js';
import { httpError } from '../../shared/errors.js';
import { isUuid } from '../../shared/identifiers.js';
import { findUserById } from '../users/users.service.js';
import { getFormTree } from '../forms/forms.service.js';
import { effectiveParams } from '../company-params/company-params.service.js';
import { saveUploadedFile } from '../files/files.service.js';
import { writeLog } from '../logs/logs.service.js';
import {
  ANSWER_COLUMNS,
  ANALYSIS_COLUMNS,
  createOtp,
  formatAnswers,
  getDirectoryEntry,
  invitationUrl,
  summarizeUser,
  verifyInvitationOtp,
} from '../invitations/invitations.service.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function resolvePublicInvitation(app, invitationId) {
  const entry = await getDirectoryEntry(app, invitationId);
  if (!entry) throw httpError(404, 'Invitación no encontrada.');

  const company = await app.db.getCompany(entry.companyId);
  if (!company || !company.active) throw httpError(403, 'La empresa no está activa.');

  const pool = await app.db.companyPool(company);
  const { rows } = await pool.query(
    `SELECT id, "userId", "typeForm", "createdBy", active, "lastUpdate", "dateCreated"
     FROM invitations WHERE id = $1`,
    [invitationId]
  );
  const invitation = rows[0];
  if (!invitation || !invitation.active) {
    throw httpError(404, 'Invitación no encontrada o inactiva.');
  }

  const user = await findUserById(app, invitation.userId);
  if (!user || !user.active) throw httpError(403, 'El usuario asignado no está activo.');

  return { entry, company, pool, invitation, user };
}

function activeTree(tree) {
  return {
    ...tree,
    sections: (tree.sections ?? [])
      .filter((section) => section.active !== false)
      .map((section) => ({
        ...section,
        inputs: (section.inputs ?? []).filter((input) => input.active !== false),
      })),
  };
}

async function buildSessionPayload(app, pool, invitation, user) {
  const tree = await getFormTree(pool, invitation.typeForm);
  const answersRes = await pool.query(
    `SELECT ${ANSWER_COLUMNS} FROM "formAnswers" WHERE "invitationId" = $1`,
    [invitation.id]
  );

  return {
    user: summarizeUser(user),
    invitation: {
      id: invitation.id,
      userId: invitation.userId,
      typeForm: invitation.typeForm,
      active: invitation.active,
      url: invitationUrl(invitation.id),
    },
    form: activeTree(tree),
    answers: formatAnswers(answersRes.rows[0], invitation.id),
  };
}

export async function requestOtp(app, invitationId) {
  const { pool, invitation } = await resolvePublicInvitation(app, invitationId);
  const otp = await createOtp(app, pool, invitation.id);
  const response = { sent: true, expiresAt: otp.expiresAt };
  if (config.otp.exposeCode) response.otp = otp.code;
  return response;
}

export async function verifyOtp(app, invitationId, code) {
  const { company, pool, invitation, user } = await resolvePublicInvitation(app, invitationId);
  const result = await verifyInvitationOtp(app, pool, invitation.id, code);
  if (!result.ok) throw httpError(result.statusCode, result.message);

  const token = app.jwt.sign(
    {
      kind: 'formFill',
      invitationId: invitation.id,
      companyId: company.id,
      userId: user.id,
    },
    { expiresIn: config.otp.fillTokenExpiresIn }
  );

  const payload = await buildSessionPayload(app, pool, invitation, user);
  return { token, ...payload };
}

export async function getFillSession(app, request) {
  const header = request.headers.authorization;
  if (!header || !String(header).startsWith('Bearer ')) {
    throw httpError(401, 'Token de llenado ausente.');
  }
  const token = String(header).slice(7).trim();

  let payload;
  try {
    payload = app.jwt.verify(token);
  } catch {
    throw httpError(401, 'Token de llenado no válido o vencido.');
  }
  if (!payload || payload.kind !== 'formFill' || !isUuid(payload.invitationId)) {
    throw httpError(401, 'Token de llenado no válido.');
  }

  const session = await resolvePublicInvitation(app, payload.invitationId);
  if (session.invitation.userId !== payload.userId) {
    throw httpError(401, 'Token de llenado no válido.');
  }
  return session;
}

export async function getSession(app, request) {
  const { pool, invitation, user } = await getFillSession(app, request);
  return buildSessionPayload(app, pool, invitation, user);
}

async function validateSubmission(app, pool, tree, values) {
  const errors = [];
  const paramCache = new Map();
  const fileRefs = [];

  const addError = (input, message) => {
    errors.push({ input: input.name, inputId: input.id, message });
  };

  for (const section of (tree.sections ?? []).filter((item) => item.active !== false)) {
    for (const input of (section.inputs ?? []).filter((item) => item.active !== false)) {
      const value = values?.[input.name];
      const isMissing =
        value === undefined ||
        value === null ||
        (typeof value === 'string' && value.trim() === '') ||
        (Array.isArray(value) && value.length === 0) ||
        (input.type === 'checkbox' && value === false);

      if (isMissing) {
        if (input.requiered) addError(input, 'El campo es obligatorio.');
        continue;
      }

      let normalizedValue = value;

      switch (input.type) {
        case 'text':
        case 'textarea':
          if (typeof value !== 'string') {
            addError(input, 'Debe ser un texto.');
            continue;
          }
          break;
        case 'email':
          if (typeof value !== 'string' || !EMAIL_PATTERN.test(value.trim())) {
            addError(input, 'Debe ser un correo electrónico válido.');
            continue;
          }
          break;
        case 'number': {
          if (typeof value === 'boolean' || typeof value === 'object') {
            addError(input, 'Debe ser un número válido.');
            continue;
          }
          const numeric = Number(value);
          if (!Number.isFinite(numeric)) {
            addError(input, 'Debe ser un número válido.');
            continue;
          }
          normalizedValue = numeric;
          break;
        }
        case 'date':
          if (typeof value !== 'string' || Number.isNaN(Date.parse(value))) {
            addError(input, 'Debe ser una fecha válida.');
            continue;
          }
          break;
        case 'checkbox':
          if (typeof value !== 'boolean') {
            addError(input, 'Debe ser verdadero o falso.');
            continue;
          }
          break;
        case 'select': {
          if (typeof value !== 'string' && typeof value !== 'number') {
            addError(input, 'Opción no válida.');
            continue;
          }
          if (input.optionParam) {
            let options = paramCache.get(input.optionParam);
            if (!options) {
              options = await effectiveParams(app, pool, { type: input.optionParam });
              paramCache.set(input.optionParam, options);
            }
            const allowed = new Set();
            for (const option of options) {
              for (const candidate of [option.value, option.code, option.name]) {
                if (candidate !== null && candidate !== undefined) allowed.add(String(candidate));
              }
            }
            if (allowed.size === 0 || !allowed.has(String(value))) {
              addError(input, 'Opción no válida.');
              continue;
            }
          }
          break;
        }
        case 'file': {
          const ids = Array.isArray(value) ? value : [value];
          if (ids.length === 0 || ids.some((id) => !isUuid(id))) {
            addError(input, 'Archivo no válido.');
            continue;
          }
          for (const id of ids) fileRefs.push({ id, input });
          break;
        }
        default:
          break;
      }

      const rules = Array.isArray(input.nameValidations) ? input.nameValidations : [];
      for (const rule of rules) {
        if (!rule || typeof rule !== 'object') continue;
        const ruleValue = rule.value;
        if (rule.type === 'minLength') {
          if (typeof normalizedValue === 'string' && normalizedValue.length < Number(ruleValue)) {
            addError(input, `Debe tener al menos ${ruleValue} caracteres.`);
          }
        } else if (rule.type === 'maxLength') {
          if (typeof normalizedValue === 'string' && normalizedValue.length > Number(ruleValue)) {
            addError(input, `Debe tener como máximo ${ruleValue} caracteres.`);
          }
        } else if (rule.type === 'pattern') {
          try {
            if (typeof normalizedValue === 'string' && !new RegExp(ruleValue).test(normalizedValue)) {
              addError(input, 'El formato no es válido.');
            }
          } catch {
            addError(input, 'Regla de validación no válida.');
          }
        } else if (rule.type === 'min') {
          if (Number.isFinite(Number(normalizedValue)) && Number(normalizedValue) < Number(ruleValue)) {
            addError(input, `Debe ser mayor o igual a ${ruleValue}.`);
          }
        } else if (rule.type === 'max') {
          if (Number.isFinite(Number(normalizedValue)) && Number(normalizedValue) > Number(ruleValue)) {
            addError(input, `Debe ser menor o igual a ${ruleValue}.`);
          }
        }
      }
    }
  }

  if (fileRefs.length > 0) {
    const uniqueIds = [...new Set(fileRefs.map((ref) => ref.id))];
    const { rows } = await pool.query('SELECT id FROM files WHERE id = ANY($1::uuid[])', [uniqueIds]);
    const existing = new Set(rows.map((row) => row.id));
    for (const ref of fileRefs) {
      if (!existing.has(ref.id)) {
        errors.push({
          input: ref.input.name,
          inputId: ref.input.id,
          message: 'El archivo indicado no existe en la empresa.',
        });
      }
    }
  }

  return errors;
}

export async function updateAnswers(app, request, body) {
  const { company, pool, invitation } = await getFillSession(app, request);
  if (request.params.uuid !== invitation.id) {
    throw httpError(403, 'El token no corresponde a esta invitación.');
  }

  const client = await pool.connect();
  let answers;
  let analysis = null;
  let finished = false;
  try {
    await client.query('BEGIN');
    const currentRes = await client.query(
      `SELECT ${ANSWER_COLUMNS} FROM "formAnswers" WHERE "invitationId" = $1 FOR UPDATE`,
      [invitation.id]
    );
    const current = currentRes.rows[0];
    if (current && current.formStatus === 'finish') {
      throw httpError(409, 'El formulario ya está finalizado y no admite cambios.');
    }

    const mergedValues = { ...(current?.values ?? {}), ...(body.values ?? {}) };

    if (body.formStatus === 'finish') {
      const tree = await getFormTree(pool, invitation.typeForm);
      const errors = await validateSubmission(app, pool, tree, mergedValues);
      if (errors.length > 0) {
        const err = httpError(422, 'El formulario tiene errores de validación.');
        err.errors = errors;
        throw err;
      }

      const upsert = await client.query(
        `INSERT INTO "formAnswers" ("invitationId", "values", "formStatus", "finishedAt")
         VALUES ($1, $2::jsonb, 'finish', now())
         ON CONFLICT ("invitationId") DO UPDATE
           SET "values" = EXCLUDED."values", "formStatus" = 'finish',
               "finishedAt" = now(), "lastUpdate" = now()
         RETURNING ${ANSWER_COLUMNS}`,
        [invitation.id, JSON.stringify(mergedValues)]
      );
      answers = upsert.rows[0];

      await client.query(
        `INSERT INTO analysis ("uuidInvitacion", status, "dateStart")
         VALUES ($1, 'pending', now())
         ON CONFLICT ("uuidInvitacion") DO NOTHING`,
        [invitation.id]
      );
      const analysisRes = await client.query(
        `SELECT ${ANALYSIS_COLUMNS} FROM analysis WHERE "uuidInvitacion" = $1`,
        [invitation.id]
      );
      analysis = analysisRes.rows[0];
      finished = true;
    } else {
      const upsert = await client.query(
        `INSERT INTO "formAnswers" ("invitationId", "values", "formStatus")
         VALUES ($1, $2::jsonb, 'draft')
         ON CONFLICT ("invitationId") DO UPDATE
           SET "values" = EXCLUDED."values", "formStatus" = 'draft', "lastUpdate" = now()
         RETURNING ${ANSWER_COLUMNS}`,
        [invitation.id, JSON.stringify(mergedValues)]
      );
      answers = upsert.rows[0];
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }

  if (finished) {
    await writeLog(app, {
      companyId: company.id,
      userId: invitation.userId,
      action: 'form.finished',
      entity: 'invitation',
      entityId: invitation.id,
      detail: { typeForm: invitation.typeForm },
    });
  }

  return { answers, analysis };
}

export async function uploadPublicFile(app, session, { filename, buffer }) {
  const { pool, invitation } = session;
  const { rows } = await pool.query(
    'SELECT "formStatus" FROM "formAnswers" WHERE "invitationId" = $1',
    [invitation.id]
  );
  if (rows[0]?.formStatus === 'finish') {
    throw httpError(409, 'El formulario ya está finalizado y no admite cambios.');
  }
  return saveUploadedFile(pool, { filename, buffer });
}
