import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import {
  api,
  insertUser,
  login,
  multipartFile,
  seedCompany,
  startTestApp,
} from './helpers.js';

let ctx;
let sysAdmin;
let sysAdminToken;
let company;
let formId;
let adminToken;
let provider;
let providerToken;
let client;
let clientToken;

const PDF_CONTENT = Buffer.from('%PDF-1.4\nsoporte\n%%EOF\n');

async function finishedInvitation(targetClient = client) {
  const created = await api(ctx, 'POST', '/invitations', {
    token: providerToken,
    companyId: company.id,
    payload: { userId: targetClient.id, typeForm: formId },
  });
  assert.equal(created.status, 201, JSON.stringify(created.body));

  const otp = await api(ctx, 'POST', `/public/form/${created.body.id}/otp`);
  const verify = await api(ctx, 'POST', `/public/form/${created.body.id}/verify-otp`, {
    payload: { otp: otp.body.otp },
  });
  assert.equal(verify.status, 200);
  const fillToken = verify.body.token;

  const form = multipartFile({
    filename: 'soporte.pdf',
    contentType: 'application/pdf',
    content: PDF_CONTENT,
  });
  const uploaded = await api(ctx, 'POST', '/public/form/files', {
    token: fillToken,
    payload: form.payload,
    headers: form.headers,
  });
  assert.equal(uploaded.status, 201);

  const finished = await api(ctx, 'PATCH', `/public/form/${created.body.id}/answers`, {
    token: fillToken,
    payload: {
      values: {
        razonSocial: 'Empresa Demo S.A.S.',
        nit: '900123456-7',
        correo: 'demo@empresa.test',
        departamento: '05',
        municipio: '05001',
        valor: 150000,
        concepto: 'Servicios',
        justificacion: 'Justificación suficiente del cobro.',
        soporte: uploaded.body.id,
      },
      formStatus: 'finish',
    },
  });
  assert.equal(finished.status, 200, JSON.stringify(finished.body));
  return { invitation: created.body, analysis: finished.body.analysis };
}

before(async () => {
  ctx = await startTestApp();
  sysAdmin = await insertUser(ctx, { Rol: 'admin', companies: [] });
  sysAdminToken = (await login(ctx, sysAdmin.email, sysAdmin.password)).token;

  company = await seedCompany(ctx, {}, sysAdmin.id);
  const admin = await insertUser(ctx, { Rol: 'Administrador', companies: [company.id] });
  provider = await insertUser(ctx, { Rol: 'proveedor', companies: [company.id] });
  client = await insertUser(ctx, { Rol: 'cliente', companies: [company.id] });

  adminToken = (await login(ctx, admin.email, admin.password)).token;
  providerToken = (await login(ctx, provider.email, provider.password)).token;
  clientToken = (await login(ctx, client.email, client.password)).token;

  const forms = await api(ctx, 'GET', '/forms', { token: providerToken, companyId: company.id });
  formId = forms.body.find((form) => form.logName === 'datos_empresa_cuenta_cobro').id;
});

after(async () => {
  await ctx?.stop();
});

test('Fase 6: el proveedor lista y ve los análisis; permisos por rol y empresa', async () => {
  const { invitation, analysis } = await finishedInvitation();
  assert.ok(analysis.id);

  const list = await api(ctx, 'GET', '/analysis', { token: providerToken, companyId: company.id });
  assert.equal(list.status, 200);
  const row = list.body.find((item) => item.id === analysis.id);
  assert.ok(row);
  assert.equal(row.uuidInvitacion, invitation.id);
  assert.equal(row.status, 'pending');
  assert.equal(row.userId, client.id);
  assert.equal(row.formStatus, 'finish');
  assert.equal(row.url, `/form/${invitation.id}`);

  const byInvitation = await api(ctx, 'GET', `/analysis?uuidInvitacion=${invitation.id}`, {
    token: providerToken,
    companyId: company.id,
  });
  assert.equal(byInvitation.status, 200);
  assert.equal(byInvitation.body.length, 1);
  assert.equal(byInvitation.body[0].id, analysis.id);

  const detail = await api(ctx, 'GET', `/analysis/${analysis.id}`, {
    token: providerToken,
    companyId: company.id,
  });
  assert.equal(detail.status, 200);
  assert.equal(detail.body.id, analysis.id);
  assert.ok(detail.body.dateStart);

  const byInvDetail = await api(ctx, 'GET', `/analysis/invitation/${invitation.id}`, {
    token: providerToken,
    companyId: company.id,
  });
  assert.equal(byInvDetail.status, 200);
  assert.equal(byInvDetail.body.id, analysis.id);

  const missing = await api(ctx, 'GET', `/analysis/${crypto.randomUUID()}`, {
    token: providerToken,
    companyId: company.id,
  });
  assert.equal(missing.status, 404);

  const pendingList = await api(ctx, 'GET', '/analysis?status=pending', {
    token: providerToken,
    companyId: company.id,
  });
  assert.ok(pendingList.body.every((item) => item.status === 'pending'));

  // El Administrador de empresa puede leer; el cliente no accede al módulo.
  const adminRead = await api(ctx, 'GET', '/analysis', { token: adminToken, companyId: company.id });
  assert.equal(adminRead.status, 200);

  const clientRead = await api(ctx, 'GET', '/analysis', { token: clientToken, companyId: company.id });
  assert.equal(clientRead.status, 403);

  const noHeader = await api(ctx, 'GET', '/analysis', { token: providerToken });
  assert.equal(noHeader.status, 400);

  // Aislamiento por empresa.
  const otherCompany = await seedCompany(ctx, {}, sysAdmin.id);
  const otherAdmin = await insertUser(ctx, { Rol: 'Administrador', companies: [otherCompany.id] });
  const otherToken = (await login(ctx, otherAdmin.email, otherAdmin.password)).token;
  const otherList = await api(ctx, 'GET', '/analysis', {
    token: otherToken,
    companyId: otherCompany.id,
  });
  assert.equal(otherList.status, 200);
  assert.equal(otherList.body.length, 0);

  const crossGet = await api(ctx, 'GET', `/analysis/${analysis.id}`, {
    token: otherToken,
    companyId: otherCompany.id,
  });
  assert.equal(crossGet.status, 404);
});

test('Fase 6: actualizar análisis; al pasar a finish se fija dateEnd', async () => {
  const { invitation, analysis } = await finishedInvitation();

  const update = await api(ctx, 'PATCH', `/analysis/${analysis.id}`, {
    token: providerToken,
    companyId: company.id,
    payload: {
      status: 'in_progress',
      theme: 'Revisión de cobro',
      observation: 'Documentos completos.',
      paidTransport: true,
    },
  });
  assert.equal(update.status, 200, JSON.stringify(update.body));
  assert.equal(update.body.status, 'in_progress');
  assert.equal(update.body.theme, 'Revisión de cobro');
  assert.equal(update.body.observation, 'Documentos completos.');
  assert.equal(update.body.paidTransport, true);
  assert.equal(update.body.dateEnd, null);

  const partial = await api(ctx, 'PATCH', `/analysis/${analysis.id}`, {
    token: providerToken,
    companyId: company.id,
    payload: { observation: 'Observación ajustada.' },
  });
  assert.equal(partial.status, 200);
  assert.equal(partial.body.observation, 'Observación ajustada.');
  assert.equal(partial.body.status, 'in_progress');

  const close = await api(ctx, 'PATCH', `/analysis/${analysis.id}`, {
    token: providerToken,
    companyId: company.id,
    payload: { status: 'finish', observation: 'Cobro aprobado.' },
  });
  assert.equal(close.status, 200);
  assert.equal(close.body.status, 'finish');
  assert.ok(close.body.dateEnd, 'dateEnd debe fijarse al cerrar');
  assert.ok(new Date(close.body.dateStart).getTime() <= new Date(close.body.dateEnd).getTime());

  const finishedList = await api(ctx, 'GET', '/analysis?status=finish', {
    token: providerToken,
    companyId: company.id,
  });
  assert.ok(finishedList.body.some((item) => item.id === analysis.id));

  const paidList = await api(ctx, 'GET', '/analysis?paidTransport=true', {
    token: providerToken,
    companyId: company.id,
  });
  assert.ok(paidList.body.some((item) => item.id === analysis.id));
  assert.ok(paidList.body.every((item) => item.paidTransport === true));

  // Bitácora del cierre.
  const logs = await api(ctx, 'GET', '/logs?action=analysis.finished', { token: sysAdminToken });
  assert.equal(logs.status, 200);
  assert.ok(logs.body.some((log) => log.entityId === analysis.id));

  // Permisos de escritura y validaciones.
  const adminUpdate = await api(ctx, 'PATCH', `/analysis/${analysis.id}`, {
    token: adminToken,
    companyId: company.id,
    payload: { status: 'in_progress' },
  });
  assert.equal(adminUpdate.status, 403);

  const clientUpdate = await api(ctx, 'PATCH', `/analysis/${analysis.id}`, {
    token: clientToken,
    companyId: company.id,
    payload: { observation: 'No permitido' },
  });
  assert.equal(clientUpdate.status, 403);

  const invalidStatus = await api(ctx, 'PATCH', `/analysis/${analysis.id}`, {
    token: providerToken,
    companyId: company.id,
    payload: { status: 'cerrado' },
  });
  assert.equal(invalidStatus.status, 400);

  const emptyBody = await api(ctx, 'PATCH', `/analysis/${analysis.id}`, {
    token: providerToken,
    companyId: company.id,
    payload: {},
  });
  assert.equal(emptyBody.status, 400);

  const unknown = await api(ctx, 'PATCH', `/analysis/${crypto.randomUUID()}`, {
    token: providerToken,
    companyId: company.id,
    payload: { status: 'in_progress' },
  });
  assert.equal(unknown.status, 404);

  // El detalle de la invitación muestra el análisis cerrado.
  const detail = await api(ctx, 'GET', `/invitations/${invitation.id}`, {
    token: providerToken,
    companyId: company.id,
  });
  assert.equal(detail.status, 200);
  assert.equal(detail.body.analysis.status, 'finish');
  assert.equal(detail.body.analysis.observation, 'Cobro aprobado.');
});

test('Fase 6: no se cierra un análisis si el formulario no está finalizado', async () => {
  const invitation = await api(ctx, 'POST', '/invitations', {
    token: providerToken,
    companyId: company.id,
    payload: { userId: client.id, typeForm: formId },
  });
  assert.equal(invitation.status, 201);

  // Se simula un análisis existente para una invitación sin formulario finalizado.
  const pool = await ctx.app.db.companyPool(company);
  const inserted = await pool.query(
    `INSERT INTO analysis ("uuidInvitacion", status, theme) VALUES ($1, 'pending', 'Tema') RETURNING id`,
    [invitation.body.id]
  );
  const analysisId = inserted.rows[0].id;

  const close = await api(ctx, 'PATCH', `/analysis/${analysisId}`, {
    token: providerToken,
    companyId: company.id,
    payload: { status: 'finish' },
  });
  assert.equal(close.status, 409);

  const after = await api(ctx, 'GET', `/analysis/${analysisId}`, {
    token: providerToken,
    companyId: company.id,
  });
  assert.equal(after.body.status, 'pending');
  assert.equal(after.body.dateEnd, null);

  // Otros campos sí se pueden editar.
  const theme = await api(ctx, 'PATCH', `/analysis/${analysisId}`, {
    token: providerToken,
    companyId: company.id,
    payload: { theme: 'Tema actualizado' },
  });
  assert.equal(theme.status, 200);
  assert.equal(theme.body.theme, 'Tema actualizado');
  assert.equal(theme.body.dateEnd, null);
});

test('Fase 6: el cliente en sesión solo lee sus invitaciones', async () => {
  const otherClient = await insertUser(ctx, { Rol: 'cliente', companies: [company.id] });
  const otherToken = (await login(ctx, otherClient.email, otherClient.password)).token;

  const own = await finishedInvitation(client);
  const foreign = await finishedInvitation(otherClient);

  // Cierra el análisis propio para verlo desde el cliente.
  await api(ctx, 'PATCH', `/analysis/${own.analysis.id}`, {
    token: providerToken,
    companyId: company.id,
    payload: { status: 'finish', theme: 'Tema cliente', observation: 'Listo' },
  });

  const list = await api(ctx, 'GET', '/invitations', { token: clientToken, companyId: company.id });
  assert.equal(list.status, 200);
  assert.ok(list.body.length > 0);
  assert.ok(list.body.every((item) => item.userId === client.id));

  const detail = await api(ctx, 'GET', `/invitations/${own.invitation.id}`, {
    token: clientToken,
    companyId: company.id,
  });
  assert.equal(detail.status, 200);
  assert.equal(detail.body.answers.formStatus, 'finish');
  assert.equal(detail.body.analysis.status, 'finish');
  assert.equal(detail.body.analysis.dateEnd !== null, true);

  const foreignDetail = await api(ctx, 'GET', `/invitations/${foreign.invitation.id}`, {
    token: clientToken,
    companyId: company.id,
  });
  assert.equal(foreignDetail.status, 403);

  // El cliente no puede crear, modificar ni acceder al módulo de análisis.
  const create = await api(ctx, 'POST', '/invitations', {
    token: clientToken,
    companyId: company.id,
    payload: { userId: client.id, typeForm: formId },
  });
  assert.equal(create.status, 403);

  const patchInvitation = await api(ctx, 'PATCH', `/invitations/${own.invitation.id}`, {
    token: clientToken,
    companyId: company.id,
    payload: { active: false },
  });
  assert.equal(patchInvitation.status, 404);

  const patchAnalysis = await api(ctx, 'PATCH', `/analysis/${own.analysis.id}`, {
    token: clientToken,
    companyId: company.id,
    payload: { observation: 'Intento' },
  });
  assert.equal(patchAnalysis.status, 403);

  const deleteAnalysis = await api(ctx, 'DELETE', `/analysis/${own.analysis.id}`, {
    token: clientToken,
    companyId: company.id,
  });
  assert.equal(deleteAnalysis.status, 404);

  const otherList = await api(ctx, 'GET', '/invitations', { token: otherToken, companyId: company.id });
  assert.ok(otherList.body.every((item) => item.userId === otherClient.id));
});
