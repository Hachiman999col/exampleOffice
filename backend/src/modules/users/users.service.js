import { httpError } from '../../shared/errors.js';
import { hashPassword } from '../../shared/passwords.js';
import { ROLES, VALID_ROLES } from '../../shared/roles.js';
import { writeLog } from '../logs/logs.service.js';

// Nunca se selecciona password para las respuestas.
export const USER_COLUMNS =
  'id, name, "lastName", "Rol", units, notifications, email, "typeDocument", document, addres, "lastUpdate", "dateCreated", active';

const FIELD_COLUMNS = {
  name: 'name',
  lastName: '"lastName"',
  Rol: '"Rol"',
  units: '"units"',
  notifications: '"notifications"',
  email: 'email',
  typeDocument: '"typeDocument"',
  document: 'document',
  addres: '"addres"',
  active: '"active"',
  password: '"password"',
};

const JSONB_FIELDS = new Set(['units', 'notifications']);

function handleUserWriteError(err) {
  if (err.code === '23505') {
    if (err.constraint === 'users_email_lower_unique') {
      throw httpError(409, 'Ya existe un usuario con ese correo.');
    }
    throw httpError(409, 'Ya existe un usuario con esos datos.');
  }
  if (err.code === '23503') {
    throw httpError(400, 'La empresa indicada no existe.');
  }
  if (err.code === '23514') {
    throw httpError(400, 'Los datos del usuario no cumplen las reglas permitidas.');
  }
  throw err;
}

async function companiesByUser(app, userIds) {
  const map = new Map(userIds.map((id) => [id, []]));
  if (userIds.length === 0) return map;

  const { rows } = await app.db.general.query(
    `SELECT uc."userId", c.id, c.name, c.slug, c.active
     FROM "userCompanies" uc
     JOIN companies c ON c.id = uc."companyId"
     WHERE uc."userId" = ANY($1::uuid[])
     ORDER BY c.name ASC, c.id ASC`,
    [userIds]
  );

  for (const row of rows) {
    map.get(row.userId)?.push({ id: row.id, name: row.name, slug: row.slug, active: row.active });
  }
  return map;
}

export async function attachCompanies(app, users) {
  const list = Array.isArray(users) ? users : [users];
  const map = await companiesByUser(app, list.map((user) => user.id));
  return list.map((user) => ({ ...user, companies: map.get(user.id) ?? [] }));
}

async function getCompanyIdsForUser(app, userId) {
  const { rows } = await app.db.general.query(
    'SELECT "companyId" FROM "userCompanies" WHERE "userId" = $1 ORDER BY "companyId" ASC',
    [userId]
  );
  return rows.map((row) => row.companyId);
}

function requestedCompanies(data) {
  if (data.companies !== undefined) return { provided: true, ids: data.companies };
  if (data.company !== undefined) return { provided: true, ids: data.company ? [data.company] : [] };
  return { provided: false, ids: [] };
}

async function resolveRoleAndCompanies(app, { Rol, companyIds, explicitCompanies }) {
  const role = typeof Rol === 'string' ? Rol.trim() : Rol;
  if (!VALID_ROLES.includes(role)) {
    throw httpError(400, `Rol no válido. Valores permitidos: ${VALID_ROLES.join(', ')}.`);
  }

  const ids = [...new Set(companyIds.map((id) => String(id).toLowerCase()))];

  if (role === ROLES.SYSTEM_ADMIN) {
    if (explicitCompanies && ids.length > 0) {
      throw httpError(400, 'El administrador del sistema no pertenece a empresas.');
    }
    return { role, companyIds: [] };
  }

  if (ids.length === 0) {
    throw httpError(400, 'Un usuario con rol de empresa debe tener al menos una empresa.');
  }

  const { rows } = await app.db.general.query(
    'SELECT id FROM companies WHERE id = ANY($1::uuid[])',
    [ids]
  );
  if (rows.length !== ids.length) {
    throw httpError(400, 'Alguna de las empresas indicadas no existe.');
  }

  return { role, companyIds: ids };
}

export async function listUsers(app, { company, role, active, limit = 100, offset = 0 }) {
  const conditions = [];
  const params = [];

  if (company) {
    params.push(company);
    conditions.push(
      `EXISTS (SELECT 1 FROM "userCompanies" uc WHERE uc."userId" = users.id AND uc."companyId" = $${params.length})`
    );
  }
  if (role) {
    params.push(role);
    conditions.push(`"Rol" = $${params.length}`);
  }
  if (typeof active === 'boolean') {
    params.push(active);
    conditions.push(`active = $${params.length}`);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  params.push(limit, offset);
  const limitParam = `$${params.length - 1}`;
  const offsetParam = `$${params.length}`;

  const { rows } = await app.db.general.query(
    `SELECT ${USER_COLUMNS} FROM users ${where} ORDER BY "dateCreated" DESC, id ASC LIMIT ${limitParam} OFFSET ${offsetParam}`,
    params
  );
  return attachCompanies(app, rows);
}

export async function findUserById(app, id) {
  const { rows } = await app.db.general.query(`SELECT ${USER_COLUMNS} FROM users WHERE id = $1`, [id]);
  return rows[0] ?? null;
}

export async function getUser(app, id) {
  const user = await findUserById(app, id);
  if (!user) throw httpError(404, 'Usuario no encontrado.');
  return (await attachCompanies(app, user))[0];
}

async function insertUserCompanies(client, userId, companyIds) {
  for (const companyId of companyIds) {
    await client.query(
      'INSERT INTO "userCompanies" ("userId", "companyId") VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [userId, companyId]
    );
  }
}

export async function createUser(app, data, actorId = null) {
  const requested = requestedCompanies(data);
  const { role, companyIds } = await resolveRoleAndCompanies(app, {
    Rol: data.Rol,
    companyIds: requested.ids,
    explicitCompanies: requested.provided,
  });
  const passwordHash = await hashPassword(data.password);

  const client = await app.db.general.connect();
  let user;
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `INSERT INTO users
        (name, "lastName", "Rol", units, notifications, email, "typeDocument", document, addres, password, active)
       VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, $6, $7, $8, $9, $10, $11)
       RETURNING ${USER_COLUMNS}`,
      [
        data.name,
        data.lastName,
        role,
        JSON.stringify(data.units ?? []),
        JSON.stringify(data.notifications ?? []),
        data.email,
        data.typeDocument,
        data.document,
        data.addres ?? '',
        passwordHash,
        data.active ?? true,
      ]
    );
    user = rows[0];
    await insertUserCompanies(client, user.id, companyIds);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    handleUserWriteError(err);
  } finally {
    client.release();
  }

  await writeLog(app, {
    companyId: companyIds[0] ?? null,
    userId: actorId,
    action: 'user.created',
    entity: 'user',
    entityId: user.id,
    detail: { email: user.email, Rol: user.Rol, companies: companyIds },
  });

  return getUser(app, user.id);
}

export async function updateUser(app, id, data, actorId = null) {
  const existing = await findUserById(app, id);
  if (!existing) throw httpError(404, 'Usuario no encontrado.');

  const existingCompanyIds = await getCompanyIdsForUser(app, id);
  const requested = requestedCompanies(data);
  const newRole = data.Rol !== undefined ? data.Rol : existing.Rol;
  const inputCompanyIds = requested.provided ? requested.ids : existingCompanyIds;

  const { role, companyIds } = await resolveRoleAndCompanies(app, {
    Rol: newRole,
    companyIds: inputCompanyIds,
    explicitCompanies: requested.provided,
  });

  const sets = [];
  const params = [];
  for (const key of Object.keys(FIELD_COLUMNS)) {
    if (data[key] === undefined) continue;
    let value = data[key];
    if (key === 'password') value = await hashPassword(value);
    if (key === 'Rol') value = role;
    params.push(JSONB_FIELDS.has(key) ? JSON.stringify(value) : value);
    const cast = JSONB_FIELDS.has(key) ? '::jsonb' : '';
    sets.push(`${FIELD_COLUMNS[key]} = $${params.length}${cast}`);
  }

  const replaceCompanies = requested.provided || role === ROLES.SYSTEM_ADMIN;

  if (sets.length === 0 && !replaceCompanies) {
    throw httpError(400, 'No hay campos para actualizar.');
  }

  const client = await app.db.general.connect();
  try {
    await client.query('BEGIN');
    if (sets.length > 0) {
      params.push(id);
      const { rowCount } = await client.query(
        `UPDATE users SET ${sets.join(', ')}, "lastUpdate" = now() WHERE id = $${params.length}`,
        params
      );
      if (rowCount === 0) throw httpError(404, 'Usuario no encontrado.');
    }

    if (replaceCompanies) {
      await client.query('DELETE FROM "userCompanies" WHERE "userId" = $1', [id]);
      await insertUserCompanies(client, id, companyIds);
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    if (err.statusCode) throw err;
    handleUserWriteError(err);
  } finally {
    client.release();
  }

  await writeLog(app, {
    companyId: companyIds[0] ?? existingCompanyIds[0] ?? null,
    userId: actorId,
    action: 'user.updated',
    entity: 'user',
    entityId: id,
    detail: { fields: Object.keys(data), Rol: role, companies: companyIds },
  });

  return getUser(app, id);
}

export async function deleteUser(app, id, actorId = null) {
  const existing = await findUserById(app, id);
  if (!existing) throw httpError(404, 'Usuario no encontrado.');

  const companyIds = await getCompanyIdsForUser(app, id);
  const client = await app.db.general.connect();
  try {
    await client.query('BEGIN');
    await client.query('UPDATE companies SET "mainResponsible" = NULL, "lastUpdate" = now() WHERE "mainResponsible" = $1', [id]);
    await client.query('DELETE FROM users WHERE id = $1', [id]);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }

  await writeLog(app, {
    companyId: companyIds[0] ?? null,
    userId: actorId,
    action: 'user.deleted',
    entity: 'user',
    entityId: id,
    detail: { email: existing.email, Rol: existing.Rol, companies: companyIds },
  });
}
