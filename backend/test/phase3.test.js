import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import {
  api,
  insertUser,
  login,
  multipartFile,
  seedCompany,
  startTestApp,
  uniqueValue,
} from './helpers.js';

let ctx;
let sysAdmin;
let adminToken;
let companyA;
let companyB;
let adminAUser;
let adminAToken;
let providerAToken;
let clientAToken;

before(async () => {
  ctx = await startTestApp();
  sysAdmin = await insertUser(ctx, { Rol: 'admin', companies: [] });
  adminToken = (await login(ctx, sysAdmin.email, sysAdmin.password)).token;

  companyA = await seedCompany(ctx, {}, sysAdmin.id);
  companyB = await seedCompany(ctx, {}, sysAdmin.id);

  adminAUser = await insertUser(ctx, { Rol: 'Administrador', companies: [companyA.id] });
  const provider = await insertUser(ctx, { Rol: 'proveedor', companies: [companyA.id] });
  const client = await insertUser(ctx, { Rol: 'cliente', companies: [companyA.id] });

  adminAToken = (await login(ctx, adminAUser.email, adminAUser.password)).token;
  providerAToken = (await login(ctx, provider.email, provider.password)).token;
  clientAToken = (await login(ctx, client.email, client.password)).token;
});

after(async () => {
  await ctx?.stop();
});

test('Fase 3: parámetros globales precargados (tipos de documento, departamentos y municipios)', async () => {
  const docTypes = await api(ctx, 'GET', '/params?type=documentType', {
    token: adminAToken,
    companyId: companyA.id,
  });
  assert.equal(docTypes.status, 200);
  assert.ok(docTypes.body.length >= 5);
  assert.ok(docTypes.body.some((item) => item.code === 'CC' && item.source === 'global'));
  assert.ok(docTypes.body.every((item) => item.active === true));

  const departments = await api(ctx, 'GET', '/params?type=department', {
    token: adminAToken,
    companyId: companyA.id,
  });
  assert.equal(departments.status, 200);
  assert.equal(departments.body.length, 33);
  assert.ok(departments.body.some((item) => item.code === '05' && /ANTIOQUIA/.test(item.name)));

  const municipalities = await api(ctx, 'GET', '/params?type=municipality', {
    token: adminAToken,
    companyId: companyA.id,
  });
  assert.equal(municipalities.status, 200);
  assert.equal(municipalities.body.length, 1122);

  const antioquia = await api(ctx, 'GET', '/params?type=municipality&parentCode=05', {
    token: adminAToken,
    companyId: companyA.id,
  });
  assert.equal(antioquia.status, 200);
  assert.ok(antioquia.body.length > 0);
  assert.ok(antioquia.body.every((item) => item.parentCode === '05'));
  assert.ok(antioquia.body.some((item) => item.code === '05001' && /MEDELL/.test(item.name)));

  // Solo requiere autenticación y empresa.
  const noHeader = await api(ctx, 'GET', '/params?type=documentType', { token: adminAToken });
  assert.equal(noHeader.status, 400);
});

test('Fase 3: navegación por rol según permisos del menú', async () => {
  const adminNav = await api(ctx, 'GET', '/navigation', { token: adminToken });
  assert.equal(adminNav.status, 200);
  assert.deepEqual(
    adminNav.body.map((item) => item.route).sort(),
    ['/companies', '/logs', '/users']
  );
  assert.ok(adminNav.body.every((item) => Array.isArray(item.children)));

  const companyAdminNav = await api(ctx, 'GET', '/navigation', { token: adminAToken });
  assert.equal(companyAdminNav.status, 200);
  assert.deepEqual(
    companyAdminNav.body.map((item) => item.route).sort(),
    ['/company-params', '/forms', '/legal-info', '/navigation']
  );

  const providerNav = await api(ctx, 'GET', '/navigation', { token: providerAToken });
  assert.deepEqual(providerNav.body.map((item) => item.route).sort(), ['/analysis', '/invitations']);

  const clientNav = await api(ctx, 'GET', '/navigation', { token: clientAToken });
  assert.deepEqual(clientNav.body.map((item) => item.route), ['/my-invitations']);

  const unauthorized = await api(ctx, 'GET', '/navigation');
  assert.equal(unauthorized.status, 401);
});

test('Fase 3: CRUD de menú, permisos por rol y árbol de navegación', async () => {
  const parent = await api(ctx, 'POST', '/menu', {
    token: adminToken,
    payload: { name: 'Reportes', route: '/reports', iconName: 'chart', icon: 'bar-chart' },
  });
  assert.equal(parent.status, 201);
  assert.equal(parent.body.isChild, false);
  assert.equal(parent.body.active, true);
  assert.equal(parent.body.uuidFather, null);

  const child = await api(ctx, 'POST', '/menu', {
    token: adminToken,
    payload: {
      name: 'Reportes de pagos',
      route: '/reports/payments',
      isChild: true,
      fatherName: 'Reportes',
      uuidFather: parent.body.id,
    },
  });
  assert.equal(child.status, 201);
  assert.equal(child.body.isChild, true);
  assert.equal(child.body.uuidFather, parent.body.id);

  const childWithoutFather = await api(ctx, 'POST', '/menu', {
    token: adminToken,
    payload: { name: 'Huérfano', route: '/orphan', isChild: true },
  });
  assert.equal(childWithoutFather.status, 400);

  const parentWithFather = await api(ctx, 'POST', '/menu', {
    token: adminToken,
    payload: { name: 'Padre con padre', route: '/bad', uuidFather: parent.body.id },
  });
  assert.equal(parentWithFather.status, 400);

  const unknownFather = await api(ctx, 'POST', '/menu', {
    token: adminToken,
    payload: { name: 'Hijo malo', route: '/bad2', isChild: true, uuidFather: crypto.randomUUID() },
  });
  assert.equal(unknownFather.status, 400);

  // Permisos de lectura/escritura.
  const companyAdminList = await api(ctx, 'GET', '/menu', { token: adminAToken });
  assert.equal(companyAdminList.status, 200);
  const providerList = await api(ctx, 'GET', '/menu', { token: providerAToken });
  assert.equal(providerList.status, 403);
  const companyAdminCreate = await api(ctx, 'POST', '/menu', {
    token: adminAToken,
    payload: { name: 'No permitido', route: '/nope' },
  });
  assert.equal(companyAdminCreate.status, 403);

  // Permisos para proveedor en padre e hijo.
  const permParent = await api(ctx, 'POST', '/menu-permissions', {
    token: adminToken,
    payload: { menuId: parent.body.id, role: 'proveedor', active: true },
  });
  assert.equal(permParent.status, 201);
  assert.equal(permParent.body.role, 'proveedor');

  const permChild = await api(ctx, 'POST', '/menu-permissions', {
    token: adminToken,
    payload: { menuId: child.body.id, role: 'proveedor', active: true },
  });
  assert.equal(permChild.status, 201);

  const providerNav = await api(ctx, 'GET', '/navigation', { token: providerAToken });
  const reportsRoot = providerNav.body.find((item) => item.route === '/reports');
  assert.ok(reportsRoot, 'el menú padre debe aparecer');
  assert.deepEqual(reportsRoot.children.map((item) => item.route), ['/reports/payments']);

  const companyAdminPermissions = await api(ctx, 'GET', '/menu-permissions?menuId=' + parent.body.id, {
    token: adminAToken,
  });
  assert.equal(companyAdminPermissions.status, 200);
  assert.equal(companyAdminPermissions.body.length, 1);

  const badRolePermission = await api(ctx, 'POST', '/menu-permissions', {
    token: adminToken,
    payload: { menuId: parent.body.id, role: 'otro', active: true },
  });
  assert.equal(badRolePermission.status, 400);

  const unknownMenuPermission = await api(ctx, 'POST', '/menu-permissions', {
    token: adminToken,
    payload: { menuId: crypto.randomUUID(), role: 'cliente', active: true },
  });
  assert.equal(unknownMenuPermission.status, 404);

  // Desactivar permiso del padre oculta todo el árbol para ese rol.
  const disabled = await api(ctx, 'PATCH', `/menu-permissions/${permParent.body.id}`, {
    token: adminToken,
    payload: { active: false },
  });
  assert.equal(disabled.status, 200);
  assert.equal(disabled.body.active, false);
  const providerNavAfter = await api(ctx, 'GET', '/navigation', { token: providerAToken });
  assert.ok(!providerNavAfter.body.some((item) => item.route === '/reports'));

  const enabledAgain = await api(ctx, 'PATCH', `/menu-permissions/${permParent.body.id}`, {
    token: adminToken,
    payload: { active: true },
  });
  assert.equal(enabledAgain.status, 200);

  // Editar menú.
  const patchedChild = await api(ctx, 'PATCH', `/menu/${child.body.id}`, {
    token: adminToken,
    payload: { name: 'Reportes de pagos actualizado' },
  });
  assert.equal(patchedChild.status, 200);
  assert.equal(patchedChild.body.name, 'Reportes de pagos actualizado');

  // No se puede borrar un padre con hijos.
  const deleteParentWithChild = await api(ctx, 'DELETE', `/menu/${parent.body.id}`, { token: adminToken });
  assert.equal(deleteParentWithChild.status, 409);

  const deletePermission = await api(ctx, 'DELETE', `/menu-permissions/${permChild.body.id}`, {
    token: adminToken,
  });
  assert.equal(deletePermission.status, 204);

  const deleteChild = await api(ctx, 'DELETE', `/menu/${child.body.id}`, { token: adminToken });
  assert.equal(deleteChild.status, 204);
  const deleteParent = await api(ctx, 'DELETE', `/menu/${parent.body.id}`, { token: adminToken });
  assert.equal(deleteParent.status, 204);

  // Los cambios de menú quedan en la bitácora.
  const logs = await api(ctx, 'GET', '/logs?action=menu.created', { token: adminToken });
  assert.equal(logs.status, 200);
  assert.ok(logs.body.some((log) => log.entityId === parent.body.id));
});

test('Fase 3: parámetros por empresa con override y aislamiento entre empresas', async () => {
  const globals = await api(ctx, 'GET', '/params?type=documentType', {
    token: adminAToken,
    companyId: companyA.id,
  });
  const cc = globals.body.find((item) => item.code === 'CC');

  // Override de CC.
  const override = await api(ctx, 'POST', '/company-params', {
    token: adminAToken,
    companyId: companyA.id,
    payload: {
      type: 'documentType',
      name: 'Cédula de ciudadanía (empresa)',
      label: 'Cédula',
      code: 'CC',
      globalParamId: cc.id,
    },
  });
  assert.equal(override.status, 201);
  assert.equal(override.body.globalParamId, cc.id);

  // Parámetro propio de la empresa.
  const custom = await api(ctx, 'POST', '/company-params', {
    token: adminAToken,
    companyId: companyA.id,
    payload: { type: 'sede', name: 'Sede Norte', code: 'NORTE', value: '1' },
  });
  assert.equal(custom.status, 201);

  const effectiveA = await api(ctx, 'GET', '/params?type=documentType', {
    token: adminAToken,
    companyId: companyA.id,
  });
  const ccEffective = effectiveA.body.find((item) => item.code === 'CC');
  assert.equal(ccEffective.source, 'company');
  assert.equal(ccEffective.id, override.body.id);
  assert.equal(ccEffective.globalParamId, cc.id);
  assert.equal(ccEffective.name, 'Cédula de ciudadanía (empresa)');
  assert.equal(effectiveA.body.filter((item) => item.code === 'CC').length, 1);

  const effectiveCustom = await api(ctx, 'GET', '/params?type=sede', {
    token: adminAToken,
    companyId: companyA.id,
  });
  assert.equal(effectiveCustom.body.length, 1);
  assert.equal(effectiveCustom.body[0].name, 'Sede Norte');

  // La empresa B no ve los cambios de A.
  const adminB = await insertUser(ctx, { Rol: 'Administrador', companies: [companyB.id] });
  const adminBToken = (await login(ctx, adminB.email, adminB.password)).token;
  const effectiveB = await api(ctx, 'GET', '/params?type=documentType', {
    token: adminBToken,
    companyId: companyB.id,
  });
  const ccB = effectiveB.body.find((item) => item.code === 'CC');
  assert.equal(ccB.source, 'global');
  assert.equal(ccB.name, 'Cédula de ciudadanía');

  // Validaciones.
  const badGlobal = await api(ctx, 'POST', '/company-params', {
    token: adminAToken,
    companyId: companyA.id,
    payload: {
      type: 'documentType',
      name: 'Inválido',
      globalParamId: crypto.randomUUID(),
    },
  });
  assert.equal(badGlobal.status, 400);

  const department = (
    await api(ctx, 'GET', '/params?type=department', { token: adminAToken, companyId: companyA.id })
  ).body[0];
  const typeMismatch = await api(ctx, 'POST', '/company-params', {
    token: adminAToken,
    companyId: companyA.id,
    payload: { type: 'documentType', name: 'Tipo errado', globalParamId: department.id },
  });
  assert.equal(typeMismatch.status, 400);

  // Override inactivo oculta el global.
  const deactivate = await api(ctx, 'PATCH', `/company-params/${override.body.id}`, {
    token: adminAToken,
    companyId: companyA.id,
    payload: { active: false },
  });
  assert.equal(deactivate.status, 200);
  const hidden = await api(ctx, 'GET', '/params?type=documentType', {
    token: adminAToken,
    companyId: companyA.id,
  });
  assert.ok(!hidden.body.some((item) => item.code === 'CC'));

  // Permisos: proveedor lee /params pero no administra /company-params.
  const providerRead = await api(ctx, 'GET', '/params?type=documentType', {
    token: providerAToken,
    companyId: companyA.id,
  });
  assert.equal(providerRead.status, 200);
  const providerList = await api(ctx, 'GET', '/company-params', {
    token: providerAToken,
    companyId: companyA.id,
  });
  assert.equal(providerList.status, 403);
  const providerCreate = await api(ctx, 'POST', '/company-params', {
    token: providerAToken,
    companyId: companyA.id,
    payload: { type: 'sede', name: 'No permitido' },
  });
  assert.equal(providerCreate.status, 403);

  const updateCustom = await api(ctx, 'PATCH', `/company-params/${custom.body.id}`, {
    token: adminAToken,
    companyId: companyA.id,
    payload: { name: 'Sede Norte actualizada' },
  });
  assert.equal(updateCustom.status, 200);
  assert.equal(updateCustom.body.name, 'Sede Norte actualizada');

  const deleteCustom = await api(ctx, 'DELETE', `/company-params/${custom.body.id}`, {
    token: adminAToken,
    companyId: companyA.id,
  });
  assert.equal(deleteCustom.status, 204);
});

test('Fase 3: información legal por empresa con archivo y enlaces', async () => {
  const pdf = Buffer.from('%PDF-1.4\ncontenido legal\n%%EOF\n');
  const form = multipartFile({ filename: 'politica.pdf', contentType: 'application/pdf', content: pdf });
  const uploaded = await api(ctx, 'POST', '/files', {
    token: adminAToken,
    companyId: companyA.id,
    payload: form.payload,
    headers: form.headers,
  });
  assert.equal(uploaded.status, 201);

  const created = await api(ctx, 'POST', '/legal-info', {
    token: adminAToken,
    companyId: companyA.id,
    payload: {
      name: `Politica ${uniqueValue('legal')}`,
      title: 'Política de tratamiento de datos',
      content: 'Contenido de la política.',
      links: [{ label: 'Portal', url: 'https://example.com/privacidad' }],
      file: uploaded.body.id,
    },
  });
  assert.equal(created.status, 201);
  assert.equal(created.body.file, uploaded.body.id);
  assert.deepEqual(created.body.links, [{ label: 'Portal', url: 'https://example.com/privacidad' }]);
  assert.equal(created.body.active, true);

  const listed = await api(ctx, 'GET', '/legal-info', {
    token: providerAToken,
    companyId: companyA.id,
  });
  assert.equal(listed.status, 200);
  assert.ok(listed.body.some((item) => item.id === created.body.id));

  const fetched = await api(ctx, 'GET', `/legal-info/${created.body.id}`, {
    token: clientAToken,
    companyId: companyA.id,
  });
  assert.equal(fetched.status, 200);

  // Solo el Administrador escribe.
  const providerCreate = await api(ctx, 'POST', '/legal-info', {
    token: providerAToken,
    companyId: companyA.id,
    payload: { name: 'No', title: 'No', content: 'No' },
  });
  assert.equal(providerCreate.status, 403);

  const badFile = await api(ctx, 'POST', '/legal-info', {
    token: adminAToken,
    companyId: companyA.id,
    payload: { name: 'Malo', title: 'Malo', content: 'Malo', file: crypto.randomUUID() },
  });
  assert.equal(badFile.status, 400);

  const badLinks = await api(ctx, 'POST', '/legal-info', {
    token: adminAToken,
    companyId: companyA.id,
    payload: { name: 'Malo', title: 'Malo', content: 'Malo', links: [{ label: 'Sin url' }] },
  });
  assert.equal(badLinks.status, 400);

  const updated = await api(ctx, 'PATCH', `/legal-info/${created.body.id}`, {
    token: adminAToken,
    companyId: companyA.id,
    payload: { title: 'Título actualizado', links: [] },
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.title, 'Título actualizado');
  assert.deepEqual(updated.body.links, []);

  // Otra empresa no ve la información legal de A.
  const adminB = await insertUser(ctx, { Rol: 'Administrador', companies: [companyB.id] });
  const adminBToken = (await login(ctx, adminB.email, adminB.password)).token;
  const otherCompany = await api(ctx, 'GET', '/legal-info', {
    token: adminBToken,
    companyId: companyB.id,
  });
  assert.equal(otherCompany.status, 200);
  assert.ok(!otherCompany.body.some((item) => item.id === created.body.id));

  // Si se borra el archivo, la información legal conserva el registro y el archivo queda nulo.
  const second = await api(ctx, 'POST', '/legal-info', {
    token: adminAToken,
    companyId: companyA.id,
    payload: { name: 'Con archivo', title: 'Título', content: 'Contenido', file: uploaded.body.id },
  });
  assert.equal(second.status, 201);
  const deleteFile = await api(ctx, 'DELETE', `/files/${uploaded.body.id}`, {
    token: adminAToken,
    companyId: companyA.id,
  });
  assert.equal(deleteFile.status, 204);
  const afterFileDelete = await api(ctx, 'GET', `/legal-info/${second.body.id}`, {
    token: adminAToken,
    companyId: companyA.id,
  });
  assert.equal(afterFileDelete.status, 200);
  assert.equal(afterFileDelete.body.file, null);

  const deleted = await api(ctx, 'DELETE', `/legal-info/${created.body.id}`, {
    token: adminAToken,
    companyId: companyA.id,
  });
  assert.equal(deleted.status, 204);

  const logs = await api(ctx, 'GET', `/logs?companyId=${companyA.id}&action=legalInfo.created`, {
    token: adminToken,
  });
  assert.equal(logs.status, 200);
  assert.ok(logs.body.some((log) => log.entityId === created.body.id));
});
