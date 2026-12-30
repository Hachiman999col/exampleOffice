import { httpError } from '../../shared/errors.js';
import { isUuid } from '../../shared/identifiers.js';
import { VALID_ROLES } from '../../shared/roles.js';
import { writeLog } from '../logs/logs.service.js';

const MENU_COLUMNS =
  'id, name, "iconName", route, icon, "isChild", "fatherName", "uuidFather", active, "lastUpdate", "dateCreated"';

const PERMISSION_COLUMNS =
  'id, "menuId", role, active, "lastUpdate", "dateCreated"';

const MENU_FIELDS = {
  name: 'name',
  iconName: '"iconName"',
  route: 'route',
  icon: 'icon',
  isChild: '"isChild"',
  fatherName: '"fatherName"',
  uuidFather: '"uuidFather"',
  active: '"active"',
};

export async function listMenu(app, { active } = {}) {
  const params = [];
  let where = '';
  if (typeof active === 'boolean') {
    params.push(active);
    where = `WHERE active = $${params.length}`;
  }
  const { rows } = await app.db.general.query(
    `SELECT ${MENU_COLUMNS} FROM menu ${where} ORDER BY "isChild" ASC, name ASC`,
    params
  );
  return rows;
}

export async function getMenuItem(app, id) {
  const { rows } = await app.db.general.query(`SELECT ${MENU_COLUMNS} FROM menu WHERE id = $1`, [id]);
  if (!rows[0]) throw httpError(404, 'Elemento de menú no encontrado.');
  return rows[0];
}

async function resolveFather(app, { isChild, uuidFather }) {
  if (!isChild) {
    if (uuidFather) throw httpError(400, 'Un elemento padre no puede tener uuidFather.');
    return null;
  }
  if (!uuidFather) throw httpError(400, 'Un elemento hijo requiere uuidFather.');
  if (!isUuid(uuidFather)) throw httpError(400, 'uuidFather no es un UUID válido.');
  const { rowCount } = await app.db.general.query('SELECT 1 FROM menu WHERE id = $1', [uuidFather]);
  if (rowCount === 0) throw httpError(400, 'El elemento padre indicado no existe.');
  return uuidFather;
}

export async function createMenuItem(app, data, actorId = null) {
  const isChild = data.isChild ?? false;
  const uuidFather = await resolveFather(app, { isChild, uuidFather: data.uuidFather ?? null });

  const { rows } = await app.db.general.query(
    `INSERT INTO menu (name, "iconName", route, icon, "isChild", "fatherName", "uuidFather", active)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING ${MENU_COLUMNS}`,
    [
      data.name,
      data.iconName ?? null,
      data.route,
      data.icon ?? null,
      isChild,
      data.fatherName ?? null,
      uuidFather,
      data.active ?? true,
    ]
  );
  const item = rows[0];

  await writeLog(app, {
    userId: actorId,
    action: 'menu.created',
    entity: 'menu',
    entityId: item.id,
    detail: { name: item.name, route: item.route },
  });

  return item;
}

export async function updateMenuItem(app, id, data, actorId = null) {
  const existing = await getMenuItem(app, id);

  const mergedIsChild = data.isChild ?? existing.isChild;
  const mergedFather = data.uuidFather !== undefined ? data.uuidFather : existing.uuidFather;
  const uuidFather = await resolveFather(app, {
    isChild: mergedIsChild,
    uuidFather: mergedFather,
  });
  if (uuidFather === id) throw httpError(400, 'Un elemento no puede ser padre de sí mismo.');

  const sets = [];
  const params = [];
  for (const [key, column] of Object.entries(MENU_FIELDS)) {
    if (key === 'uuidFather') {
      if (data.uuidFather === undefined && data.isChild === undefined) continue;
      params.push(mergedIsChild ? uuidFather : null);
      sets.push(`${column} = $${params.length}`);
      continue;
    }
    if (data[key] === undefined) continue;
    params.push(data[key]);
    sets.push(`${column} = $${params.length}`);
  }

  if (sets.length === 0) throw httpError(400, 'No hay campos para actualizar.');

  params.push(id);
  const { rows } = await app.db.general.query(
    `UPDATE menu SET ${sets.join(', ')}, "lastUpdate" = now()
     WHERE id = $${params.length} RETURNING ${MENU_COLUMNS}`,
    params
  );

  await writeLog(app, {
    userId: actorId,
    action: 'menu.updated',
    entity: 'menu',
    entityId: id,
    detail: { fields: Object.keys(data) },
  });

  return rows[0];
}

export async function deleteMenuItem(app, id, actorId = null) {
  await getMenuItem(app, id);
  const { rowCount } = await app.db.general.query(
    'SELECT 1 FROM menu WHERE "uuidFather" = $1 LIMIT 1',
    [id]
  );
  if (rowCount > 0) throw httpError(409, 'El elemento tiene hijos; elimínalos primero.');

  await app.db.general.query('DELETE FROM menu WHERE id = $1', [id]);

  await writeLog(app, {
    userId: actorId,
    action: 'menu.deleted',
    entity: 'menu',
    entityId: id,
  });
}

export async function listPermissions(app, { menuId, role } = {}) {
  const conditions = [];
  const params = [];
  if (menuId) {
    params.push(menuId);
    conditions.push(`"menuId" = $${params.length}`);
  }
  if (role) {
    params.push(role);
    conditions.push(`role = $${params.length}`);
  }
  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const { rows } = await app.db.general.query(
    `SELECT ${PERMISSION_COLUMNS} FROM "menuPermissions" ${where} ORDER BY "menuId", role`,
    params
  );
  return rows;
}

export async function setPermission(app, { menuId, role, active = true }, actorId = null) {
  if (!VALID_ROLES.includes(role)) {
    throw httpError(400, `Rol no válido. Valores permitidos: ${VALID_ROLES.join(', ')}.`);
  }
  await getMenuItem(app, menuId);

  const { rows } = await app.db.general.query(
    `INSERT INTO "menuPermissions" ("menuId", role, active)
     VALUES ($1, $2, $3)
     ON CONFLICT ("menuId", role) DO UPDATE SET active = EXCLUDED.active, "lastUpdate" = now()
     RETURNING ${PERMISSION_COLUMNS}`,
    [menuId, role, active]
  );
  const permission = rows[0];

  await writeLog(app, {
    userId: actorId,
    action: 'menuPermission.updated',
    entity: 'menuPermission',
    entityId: permission.id,
    detail: { menuId, role, active },
  });

  return permission;
}

export async function updatePermission(app, id, { active }, actorId = null) {
  const { rows } = await app.db.general.query(
    `UPDATE "menuPermissions" SET active = $1, "lastUpdate" = now()
     WHERE id = $2 RETURNING ${PERMISSION_COLUMNS}`,
    [active, id]
  );
  if (!rows[0]) throw httpError(404, 'Permiso de menú no encontrado.');

  await writeLog(app, {
    userId: actorId,
    action: 'menuPermission.updated',
    entity: 'menuPermission',
    entityId: id,
    detail: { active },
  });

  return rows[0];
}

export async function deletePermission(app, id, actorId = null) {
  const { rowCount } = await app.db.general.query('DELETE FROM "menuPermissions" WHERE id = $1', [id]);
  if (rowCount === 0) throw httpError(404, 'Permiso de menú no encontrado.');
  await writeLog(app, {
    userId: actorId,
    action: 'menuPermission.deleted',
    entity: 'menuPermission',
    entityId: id,
  });
}

// Devuelve el menú activo permitido para un rol, armado como árbol padre → hijos.
export async function getNavigation(app, role) {
  const { rows } = await app.db.general.query(
    `SELECT m.id, m.name, m."iconName", m.route, m.icon, m."isChild", m."fatherName", m."uuidFather", m.active
     FROM menu m
     JOIN "menuPermissions" p ON p."menuId" = m.id AND p.role = $1 AND p.active = true
     WHERE m.active = true
     ORDER BY m."isChild" ASC, m.name ASC`,
    [role]
  );

  const roots = new Map();
  const children = [];
  for (const row of rows) {
    if (row.isChild) children.push(row);
    else roots.set(row.id, { ...row, children: [] });
  }
  for (const child of children) {
    const parent = roots.get(child.uuidFather);
    if (parent) parent.children.push(child);
  }
  return [...roots.values()];
}
