import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import {
  api,
  backendRoot,
  insertUser,
  login,
  seedCompany,
  startTestApp,
  uniqueDocument,
  uniqueEmail,
  uniqueValue,
} from './helpers.js';

const execFileAsync = promisify(execFile);

let ctx;
let admin;
let adminToken;

async function runCreateAdmin(args, env) {
  return execFileAsync(process.execPath, ['src/cli/create-admin.js', ...args], {
    cwd: backendRoot,
    env: { ...process.env, ...env },
  });
}

before(async () => {
  ctx = await startTestApp();

  const email = uniqueEmail('sysadmin');
  await runCreateAdmin(
    ['--email', email, '--password', 'Password123', '--document', uniqueDocument(), '--name', 'Admin', '--lastName', 'Sistema'],
    { DB_GENERAL_NAME: ctx.dbName }
  );

  const session = await login(ctx, email, 'Password123');
  admin = session.user;
  adminToken = session.token;
});

after(async () => {
  await ctx.stop();
});

test('Fase 1: create-admin crea un administrador del sistema sin empresa', async () => {
  assert.equal(admin.Rol, 'admin');
  assert.deepEqual(admin.companies, []);

  const me = await api(ctx, 'GET', '/auth/me', { token: adminToken });
  assert.equal(me.status, 200);
  assert.equal(me.body.Rol, 'admin');
  assert.deepEqual(me.body.companies, []);

  const { rows } = await ctx.app.db.general.query(
    'SELECT 1 FROM "userCompanies" WHERE "userId" = $1',
    [admin.id]
  );
  assert.equal(rows.length, 0);
});

test('Fase 1: el admin crea empresas con datos legales y las actualiza', async () => {
  const slug = uniqueValue('emp_uno').replace(/[^a-z0-9_]/g, '');
  const created = await api(ctx, 'POST', '/companies', {
    token: adminToken,
    payload: { name: 'Empresa Uno', slug, legalName: 'Empresa Uno S.A.S.', nit: '900123456-7' },
  });
  assert.equal(created.status, 201);
  const company = created.body;
  assert.equal(company.name, 'Empresa Uno');
  assert.equal(company.legalName, 'Empresa Uno S.A.S.');
  assert.equal(company.nit, '900123456-7');
  assert.equal(company.mainResponsible, null);
  assert.equal(company.logoFileId, null);
  assert.equal(company.active, true);

  const list = await api(ctx, 'GET', '/companies', { token: adminToken });
  assert.equal(list.status, 200);
  assert.ok(list.body.some((item) => item.id === company.id));

  const patched = await api(ctx, 'PATCH', `/companies/${company.id}`, {
    token: adminToken,
    payload: { nit: '900999-1', legalName: 'Empresa Uno Legal S.A.S.' },
  });
  assert.equal(patched.status, 200);
  assert.equal(patched.body.nit, '900999-1');
  assert.equal(patched.body.legalName, 'Empresa Uno Legal S.A.S.');

  const notFound = await api(ctx, 'GET', `/companies/${crypto.randomUUID()}`, { token: adminToken });
  assert.equal(notFound.status, 404);
});

test('Fase 1: un usuario de empresa recibe 403 en companies, users y logs', async () => {
  const company = await seedCompany(ctx, {}, admin.id);
  const adminEmpresa = await insertUser(ctx, {
    Rol: 'Administrador',
    companies: [company.id],
  });
  const session = await login(ctx, adminEmpresa.email, adminEmpresa.password);
  const validUserPayload = {
    name: 'Intruso',
    lastName: 'Prueba',
    Rol: 'cliente',
    email: uniqueEmail('intruso'),
    typeDocument: 'CC',
    document: uniqueDocument(),
    password: 'Password123',
    companies: [company.id],
  };

  for (const [method, url, payload] of [
    ['GET', '/companies'],
    ['POST', '/companies', { name: 'No permitida' }],
    ['GET', '/users'],
    ['POST', '/users', validUserPayload],
    ['GET', '/logs'],
  ]) {
    const res = await api(ctx, method, url, { token: session.token, payload });
    assert.equal(res.status, 403, `${method} ${url} debe responder 403`);
  }
});

test('Fase 1: validaciones de usuarios, roles y empresas', async () => {
  const companyA = await seedCompany(ctx, {}, admin.id);
  const companyB = await seedCompany(ctx, {}, admin.id);
  const baseEmail = uniqueEmail('val');

  const adminWithCompany = await api(ctx, 'POST', '/users', {
    token: adminToken,
    payload: {
      name: 'Admin',
      lastName: 'Mal',
      Rol: 'admin',
      email: baseEmail,
      typeDocument: 'CC',
      document: uniqueDocument(),
      password: 'Password123',
      companies: [companyA.id],
    },
  });
  assert.equal(adminWithCompany.status, 400);

  const clientWithoutCompany = await api(ctx, 'POST', '/users', {
    token: adminToken,
    payload: {
      name: 'Cliente',
      lastName: 'Sin Empresa',
      Rol: 'cliente',
      email: uniqueEmail('sinempresa'),
      typeDocument: 'CC',
      document: uniqueDocument(),
      password: 'Password123',
      companies: [],
    },
  });
  assert.equal(clientWithoutCompany.status, 400);

  const invalidRole = await api(ctx, 'POST', '/users', {
    token: adminToken,
    payload: {
      name: 'Raro',
      lastName: 'Rol',
      Rol: 'superusuario',
      email: uniqueEmail('rolmalo'),
      typeDocument: 'CC',
      document: uniqueDocument(),
      password: 'Password123',
      companies: [companyA.id],
    },
  });
  assert.equal(invalidRole.status, 400);

  const missingCompany = await api(ctx, 'POST', '/users', {
    token: adminToken,
    payload: {
      name: 'Cliente',
      lastName: 'Empresa Falsa',
      Rol: 'cliente',
      email: uniqueEmail('falsa'),
      typeDocument: 'CC',
      document: uniqueDocument(),
      password: 'Password123',
      companies: [crypto.randomUUID()],
    },
  });
  assert.equal(missingCompany.status, 400);

  const email = uniqueEmail('adm_empresa');
  const created = await api(ctx, 'POST', '/users', {
    token: adminToken,
    payload: {
      name: 'Ana',
      lastName: 'Admin',
      Rol: 'Administrador',
      email,
      typeDocument: 'CC',
      document: uniqueDocument(),
      password: 'Password123',
      companies: [companyA.id],
    },
  });
  assert.equal(created.status, 201);
  assert.equal(created.body.Rol, 'Administrador');
  assert.deepEqual(created.body.companies.map((c) => c.id), [companyA.id]);

  const duplicate = await api(ctx, 'POST', '/users', {
    token: adminToken,
    payload: {
      name: 'Otra',
      lastName: 'Persona',
      Rol: 'cliente',
      email: email.toUpperCase(),
      typeDocument: 'CC',
      document: uniqueDocument(),
      password: 'Password123',
      companies: [companyA.id],
    },
  });
  assert.equal(duplicate.status, 409);

  // Asignar una segunda empresa.
  const multi = await api(ctx, 'PATCH', `/users/${created.body.id}`, {
    token: adminToken,
    payload: { companies: [companyA.id, companyB.id] },
  });
  assert.equal(multi.status, 200);
  assert.deepEqual(multi.body.companies.map((c) => c.id).sort(), [companyA.id, companyB.id].sort());

  // El responsable principal debe pertenecer a la empresa.
  const outsider = await insertUser(ctx, { Rol: 'cliente', companies: [companyB.id] });
  const badResponsible = await api(ctx, 'PATCH', `/companies/${companyA.id}`, {
    token: adminToken,
    payload: { mainResponsible: outsider.id },
  });
  assert.equal(badResponsible.status, 400);

  const goodResponsible = await api(ctx, 'PATCH', `/companies/${companyA.id}`, {
    token: adminToken,
    payload: { mainResponsible: created.body.id },
  });
  assert.equal(goodResponsible.status, 200);
  assert.equal(goodResponsible.body.mainResponsible, created.body.id);

  // Cambiar a admin exige quitar las empresas.
  const adminWithCompanies = await api(ctx, 'PATCH', `/users/${created.body.id}`, {
    token: adminToken,
    payload: { Rol: 'admin', companies: [companyA.id] },
  });
  assert.equal(adminWithCompanies.status, 400);

  const toAdmin = await api(ctx, 'PATCH', `/users/${created.body.id}`, {
    token: adminToken,
    payload: { Rol: 'admin' },
  });
  assert.equal(toAdmin.status, 200);
  assert.deepEqual(toAdmin.body.companies, []);

  // La lista filtra por empresa y por rol.
  const byCompany = await api(ctx, 'GET', `/users?company=${companyB.id}`, { token: adminToken });
  assert.equal(byCompany.status, 200);
  assert.ok(byCompany.body.every((u) => u.companies.some((c) => c.id === companyB.id)));
  assert.ok(byCompany.body.some((u) => u.id === outsider.id));
});

test('Fase 1: x-company-id exige UUID, empresa activa y pertenencia', async () => {
  const companyA = await seedCompany(ctx, {}, admin.id);
  const companyB = await seedCompany(ctx, {}, admin.id);

  const adminA = await insertUser(ctx, {
    Rol: 'Administrador',
    companies: [companyA.id],
  });
  const providerB = await insertUser(ctx, {
    Rol: 'proveedor',
    companies: [companyB.id],
  });
  const multi = await insertUser(ctx, {
    Rol: 'cliente',
    companies: [companyA.id, companyB.id],
  });

  const tokenAdminA = (await login(ctx, adminA.email, adminA.password)).token;
  const tokenProviderB = (await login(ctx, providerB.email, providerB.password)).token;
  const tokenMulti = (await login(ctx, multi.email, multi.password)).token;

  const noAuth = await api(ctx, 'GET', '/files', { companyId: companyA.id });
  assert.equal(noAuth.status, 401);

  const withoutHeader = await api(ctx, 'GET', '/files', { token: tokenAdminA });
  assert.equal(withoutHeader.status, 400);

  const badUuid = await api(ctx, 'GET', '/files', { token: tokenAdminA, companyId: 'no-es-uuid' });
  assert.equal(badUuid.status, 400);

  const unknownCompany = await api(ctx, 'GET', '/files', {
    token: tokenAdminA,
    companyId: crypto.randomUUID(),
  });
  assert.equal(unknownCompany.status, 403);

  const foreign = await api(ctx, 'GET', '/files', { token: tokenProviderB, companyId: companyA.id });
  assert.equal(foreign.status, 403);

  const own = await api(ctx, 'GET', '/files', { token: tokenAdminA, companyId: companyA.id });
  assert.equal(own.status, 200);
  assert.deepEqual(own.body, []);

  // El admin del sistema puede consultar cualquier empresa.
  const sysAdmin = await api(ctx, 'GET', '/files', { token: adminToken, companyId: companyA.id });
  assert.equal(sysAdmin.status, 200);

  // Multiempresa: el mismo usuario entra a cada empresa por separado.
  const inA = await api(ctx, 'GET', '/files', { token: tokenMulti, companyId: companyA.id });
  assert.equal(inA.status, 200);
  const inB = await api(ctx, 'GET', '/files', { token: tokenMulti, companyId: companyB.id });
  assert.equal(inB.status, 200);

  // Permisos por rol en configuración de formularios.
  const providerConfig = await api(ctx, 'GET', '/form-params', {
    token: tokenProviderB,
    companyId: companyB.id,
  });
  assert.equal(providerConfig.status, 403);

  const adminConfig = await api(ctx, 'GET', '/form-params', {
    token: tokenAdminA,
    companyId: companyA.id,
  });
  assert.equal(adminConfig.status, 200);

  const sysConfig = await api(ctx, 'GET', '/form-params', {
    token: adminToken,
    companyId: companyA.id,
  });
  assert.equal(sysConfig.status, 200);

  // Separación de datos entre empresas.
  const createdParam = await api(ctx, 'POST', '/form-params', {
    token: tokenAdminA,
    companyId: companyA.id,
    payload: { name: 'Formulario A', logName: 'form_a', userId: adminA.id },
  });
  assert.equal(createdParam.status, 201);
  const otherCompanyParams = await api(ctx, 'GET', '/form-params', {
    token: adminToken,
    companyId: companyB.id,
  });
  assert.equal(otherCompanyParams.status, 200);
  assert.ok(!otherCompanyParams.body.some((item) => item.id === createdParam.body.id));

  // Empresa inactiva: sin acceso.
  const deactivated = await api(ctx, 'PATCH', `/companies/${companyB.id}`, {
    token: adminToken,
    payload: { active: false },
  });
  assert.equal(deactivated.status, 200);
  const blocked = await api(ctx, 'GET', '/files', {
    token: tokenProviderB,
    companyId: companyB.id,
  });
  assert.equal(blocked.status, 403);

  const loginBlocked = await api(ctx, 'POST', '/auth/login', {
    payload: { email: providerB.email, password: providerB.password },
  });
  assert.equal(loginBlocked.status, 403);

  await api(ctx, 'PATCH', `/companies/${companyB.id}`, {
    token: adminToken,
    payload: { active: true },
  });
});

test('Fase 1: eliminar usuario limpia responsable y pertenencias', async () => {
  const company = await seedCompany(ctx, {}, admin.id);
  const user = await insertUser(ctx, { Rol: 'Administrador', companies: [company.id] });

  await api(ctx, 'PATCH', `/companies/${company.id}`, {
    token: adminToken,
    payload: { mainResponsible: user.id },
  });

  const deleted = await api(ctx, 'DELETE', `/users/${user.id}`, { token: adminToken });
  assert.equal(deleted.status, 204);

  const companyAfter = await api(ctx, 'GET', `/companies/${company.id}`, { token: adminToken });
  assert.equal(companyAfter.body.mainResponsible, null);

  const userAfter = await api(ctx, 'GET', `/users/${user.id}`, { token: adminToken });
  assert.equal(userAfter.status, 404);

  const memberships = await ctx.app.db.general.query(
    'SELECT 1 FROM "userCompanies" WHERE "userId" = $1',
    [user.id]
  );
  assert.equal(memberships.rowCount, 0);
});

test('Fase 1: GET /logs registra eventos y permite filtrar', async () => {
  const all = await api(ctx, 'GET', '/logs', { token: adminToken });
  assert.equal(all.status, 200);
  assert.ok(Array.isArray(all.body));
  const actions = new Set(all.body.map((log) => log.action));
  assert.ok(actions.has('company.created'));
  assert.ok(actions.has('user.created'));

  const onlyUsers = await api(ctx, 'GET', '/logs?action=user.created&limit=5', { token: adminToken });
  assert.equal(onlyUsers.status, 200);
  assert.ok(onlyUsers.body.length > 0);
  assert.ok(onlyUsers.body.every((log) => log.action === 'user.created'));
  assert.ok(onlyUsers.body.length <= 5);

  const company = await seedCompany(ctx, {}, admin.id);
  const byCompany = await api(ctx, 'GET', `/logs?companyId=${company.id}`, { token: adminToken });
  assert.equal(byCompany.status, 200);
  assert.ok(byCompany.body.length >= 1);
  assert.ok(byCompany.body.every((log) => log.companyId === company.id));

  const firstLog = all.body[0];
  const one = await api(ctx, 'GET', `/logs/${firstLog.id}`, { token: adminToken });
  assert.equal(one.status, 200);
  assert.equal(one.body.id, firstLog.id);
});
