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
let client1;
let client2;
let client1Token;
let client2Token;

const PDF_CONTENT = Buffer.from('%PDF-1.4\nsoporte de cobro\n%%EOF\n');

function validValues(overrides = {}) {
  return {
    razonSocial: 'Empresa Demo S.A.S.',
    nit: '900123456-7',
    correo: 'demo@empresa.test',
    departamento: '05',
    municipio: '05001',
    valor: 150000,
    concepto: 'Servicios prestados',
    justificacion: 'Justificación suficiente del cobro mensual.',
    ...overrides,
  };
}

async function createInvitation(clientId) {
  const res = await api(ctx, 'POST', '/invitations', {
    token: providerToken,
    companyId: company.id,
    payload: { userId: clientId, typeForm: formId },
  });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body;
}

async function startFillSession(invitationId) {
  const otpRes = await api(ctx, 'POST', `/public/form/${invitationId}/otp`);
  assert.equal(otpRes.status, 200, JSON.stringify(otpRes.body));
  assert.match(otpRes.body.otp, /^\d{6}$/);
  const verify = await api(ctx, 'POST', `/public/form/${invitationId}/verify-otp`, {
    payload: { otp: otpRes.body.otp },
  });
  assert.equal(verify.status, 200, JSON.stringify(verify.body));
  return verify.body;
}

async function uploadSupport(fillToken) {
  const form = multipartFile({
    filename: 'soporte.pdf',
    contentType: 'application/pdf',
    content: PDF_CONTENT,
  });
  return api(ctx, 'POST', '/public/form/files', {
    token: fillToken,
    payload: form.payload,
    headers: form.headers,
  });
}

before(async () => {
  ctx = await startTestApp();
  sysAdmin = await insertUser(ctx, { Rol: 'admin', companies: [] });
  sysAdminToken = (await login(ctx, sysAdmin.email, sysAdmin.password)).token;

  company = await seedCompany(ctx, {}, sysAdmin.id);
  const admin = await insertUser(ctx, { Rol: 'Administrador', companies: [company.id] });
  provider = await insertUser(ctx, { Rol: 'proveedor', companies: [company.id] });
  client1 = await insertUser(ctx, { Rol: 'cliente', companies: [company.id] });
  client2 = await insertUser(ctx, { Rol: 'cliente', companies: [company.id] });

  adminToken = (await login(ctx, admin.email, admin.password)).token;
  providerToken = (await login(ctx, provider.email, provider.password)).token;
  client1Token = (await login(ctx, client1.email, client1.password)).token;
  client2Token = (await login(ctx, client2.email, client2.password)).token;

  const forms = await api(ctx, 'GET', '/forms', { token: providerToken, companyId: company.id });
  formId = forms.body.find((form) => form.logName === 'datos_empresa_cuenta_cobro').id;
});

after(async () => {
  await ctx?.stop();
});

test('Fase 5: el proveedor crea invitaciones y valida cliente y formulario', async () => {
  const created = await createInvitation(client1.id);
  assert.equal(created.userId, client1.id);
  assert.equal(created.typeForm, formId);
  assert.equal(created.createdBy, provider.id);
  assert.equal(created.active, true);
  assert.equal(created.url, `/form/${created.id}`);
  assert.match(created.otp, /^\d{6}$/);
  assert.ok(new Date(created.otpExpiresAt).getTime() > Date.now());

  const directory = await ctx.app.db.general.query(
    'SELECT "companyId", "userId" FROM "invitationDirectory" WHERE "invitationId" = $1',
    [created.id]
  );
  assert.equal(directory.rowCount, 1);
  assert.equal(directory.rows[0].companyId, company.id);
  assert.equal(directory.rows[0].userId, client1.id);

  // El cliente debe pertenecer a la empresa y tener rol cliente.
  const providerTarget = await api(ctx, 'POST', '/invitations', {
    token: providerToken,
    companyId: company.id,
    payload: { userId: provider.id, typeForm: formId },
  });
  assert.equal(providerTarget.status, 400);

  const otherCompany = await seedCompany(ctx, {}, sysAdmin.id);
  const foreignClient = await insertUser(ctx, { Rol: 'cliente', companies: [otherCompany.id] });
  const foreignTarget = await api(ctx, 'POST', '/invitations', {
    token: providerToken,
    companyId: company.id,
    payload: { userId: foreignClient.id, typeForm: formId },
  });
  assert.equal(foreignTarget.status, 400);

  const unknownUser = await api(ctx, 'POST', '/invitations', {
    token: providerToken,
    companyId: company.id,
    payload: { userId: crypto.randomUUID(), typeForm: formId },
  });
  assert.equal(unknownUser.status, 400);

  const unknownForm = await api(ctx, 'POST', '/invitations', {
    token: providerToken,
    companyId: company.id,
    payload: { userId: client1.id, typeForm: crypto.randomUUID() },
  });
  assert.equal(unknownForm.status, 400);

  // Solo el proveedor crea invitaciones.
  const adminCreate = await api(ctx, 'POST', '/invitations', {
    token: adminToken,
    companyId: company.id,
    payload: { userId: client1.id, typeForm: formId },
  });
  assert.equal(adminCreate.status, 403);

  const clientCreate = await api(ctx, 'POST', '/invitations', {
    token: client1Token,
    companyId: company.id,
    payload: { userId: client1.id, typeForm: formId },
  });
  assert.equal(clientCreate.status, 403);

  // El proveedor reenvía un OTP nuevo.
  const resend = await api(ctx, 'POST', `/invitations/${created.id}/otp`, {
    token: providerToken,
    companyId: company.id,
  });
  assert.equal(resend.status, 200);
  assert.match(resend.body.otp, /^\d{6}$/);
  assert.equal(resend.body.url, `/form/${created.id}`);

  // Listado y detalle según rol.
  const providerList = await api(ctx, 'GET', '/invitations', {
    token: providerToken,
    companyId: company.id,
  });
  assert.equal(providerList.status, 200);
  assert.ok(providerList.body.some((item) => item.id === created.id));
  assert.equal(providerList.body.find((item) => item.id === created.id).url, `/form/${created.id}`);

  const adminList = await api(ctx, 'GET', '/invitations', {
    token: adminToken,
    companyId: company.id,
  });
  assert.equal(adminList.status, 200);
  assert.ok(adminList.body.some((item) => item.id === created.id));

  const providerDetail = await api(ctx, 'GET', `/invitations/${created.id}`, {
    token: providerToken,
    companyId: company.id,
  });
  assert.equal(providerDetail.status, 200);
  assert.equal(providerDetail.body.user.id, client1.id);
  assert.equal(providerDetail.body.form.sections.length, 2);
  assert.equal(providerDetail.body.answers.formStatus, 'draft');
  assert.equal(providerDetail.body.analysis, null);

  // El cliente solo ve sus propias invitaciones.
  const otherInvitation = await createInvitation(client2.id);
  const client1List = await api(ctx, 'GET', '/invitations', {
    token: client1Token,
    companyId: company.id,
  });
  assert.equal(client1List.status, 200);
  assert.ok(client1List.body.length > 0);
  assert.ok(client1List.body.every((item) => item.userId === client1.id));
  assert.ok(!client1List.body.some((item) => item.id === otherInvitation.id));

  const ownDetail = await api(ctx, 'GET', `/invitations/${created.id}`, {
    token: client1Token,
    companyId: company.id,
  });
  assert.equal(ownDetail.status, 200);
  assert.equal(ownDetail.body.id, created.id);

  const foreignDetail = await api(ctx, 'GET', `/invitations/${otherInvitation.id}`, {
    token: client1Token,
    companyId: company.id,
  });
  assert.equal(foreignDetail.status, 403);

  // Aislamiento por empresa.
  const otherAdmin = await insertUser(ctx, { Rol: 'Administrador', companies: [otherCompany.id] });
  const otherAdminToken = (await login(ctx, otherAdmin.email, otherAdmin.password)).token;
  const crossDetail = await api(ctx, 'GET', `/invitations/${created.id}`, {
    token: otherAdminToken,
    companyId: otherCompany.id,
  });
  assert.equal(crossDetail.status, 404);
});

test('Fase 5: OTP público rota códigos, limita intentos y devuelve formulario y usuario', async () => {
  const invitation = await createInvitation(client1.id);
  const invitationId = invitation.id;

  const unknown = await api(ctx, 'POST', `/public/form/${crypto.randomUUID()}/otp`);
  assert.equal(unknown.status, 404);

  const firstOtp = await api(ctx, 'POST', `/public/form/${invitationId}/otp`);
  assert.equal(firstOtp.status, 200);
  assert.equal(firstOtp.body.sent, true);
  assert.match(firstOtp.body.otp, /^\d{6}$/);

  // Pedir otro OTP invalida el anterior.
  const secondOtp = await api(ctx, 'POST', `/public/form/${invitationId}/otp`);
  assert.equal(secondOtp.status, 200);
  if (firstOtp.body.otp !== secondOtp.body.otp) {
    const oldCode = await api(ctx, 'POST', `/public/form/${invitationId}/verify-otp`, {
      payload: { otp: firstOtp.body.otp },
    });
    assert.equal(oldCode.status, 401);
  }

  const badFormat = await api(ctx, 'POST', `/public/form/${invitationId}/verify-otp`, {
    payload: { otp: 'abc' },
  });
  assert.equal(badFormat.status, 400);

  // Cinco intentos fallidos y luego bloqueo (un OTP nuevo reinicia los intentos).
  const retryOtp = await api(ctx, 'POST', `/public/form/${invitationId}/otp`);
  let wrong = retryOtp.body.otp === '000000' ? '111111' : '000000';
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const failed = await api(ctx, 'POST', `/public/form/${invitationId}/verify-otp`, {
      payload: { otp: wrong },
    });
    assert.equal(failed.status, 401);
    wrong = wrong === '000000' ? '111111' : '000000';
  }
  const blocked = await api(ctx, 'POST', `/public/form/${invitationId}/verify-otp`, {
    payload: { otp: retryOtp.body.otp },
  });
  assert.equal(blocked.status, 429);

  // Nuevo código y verificación correcta.
  const freshOtp = await api(ctx, 'POST', `/public/form/${invitationId}/otp`);
  const verified = await api(ctx, 'POST', `/public/form/${invitationId}/verify-otp`, {
    payload: { otp: freshOtp.body.otp },
  });
  assert.equal(verified.status, 200);
  assert.ok(verified.body.token);
  assert.equal(verified.body.user.id, client1.id);
  assert.equal(verified.body.user.email, client1.email);
  assert.equal(verified.body.user.password, undefined);
  assert.equal(verified.body.invitation.id, invitationId);
  assert.equal(verified.body.form.sections.length, 2);
  assert.ok(verified.body.form.sections.every((section) => Array.isArray(section.inputs)));
  assert.deepEqual(verified.body.answers.values, {});
  assert.equal(verified.body.answers.formStatus, 'draft');

  // El código no se puede reutilizar.
  const reused = await api(ctx, 'POST', `/public/form/${invitationId}/verify-otp`, {
    payload: { otp: freshOtp.body.otp },
  });
  assert.equal(reused.status, 401);

  // Sesión con token de llenado.
  const session = await api(ctx, 'GET', '/public/form/session', { token: verified.body.token });
  assert.equal(session.status, 200);
  assert.equal(session.body.user.id, client1.id);
  assert.equal(session.body.invitation.id, invitationId);
  assert.equal(session.body.form.sections.length, 2);

  const noToken = await api(ctx, 'GET', '/public/form/session');
  assert.equal(noToken.status, 401);
  const badToken = await api(ctx, 'GET', '/public/form/session', { token: 'no.es.token' });
  assert.equal(badToken.status, 401);
});

test('Fase 5: guardado parcial por paso sin exigir obligatorios', async () => {
  const invitation = await createInvitation(client1.id);
  const session = await startFillSession(invitation.id);
  const fillToken = session.token;

  const first = await api(ctx, 'PATCH', `/public/form/${invitation.id}/answers`, {
    token: fillToken,
    payload: { values: { razonSocial: 'Solo un campo' } },
  });
  assert.equal(first.status, 200, JSON.stringify(first.body));
  assert.equal(first.body.answers.formStatus, 'draft');
  assert.deepEqual(first.body.answers.values, { razonSocial: 'Solo un campo' });
  assert.equal(first.body.analysis, null);

  const second = await api(ctx, 'PATCH', `/public/form/${invitation.id}/answers`, {
    token: fillToken,
    payload: { values: { nit: '900', justificacion: 'texto parcial' } },
  });
  assert.equal(second.status, 200);
  assert.deepEqual(second.body.answers.values, {
    razonSocial: 'Solo un campo',
    nit: '900',
    justificacion: 'texto parcial',
  });
  assert.equal(second.body.answers.formStatus, 'draft');

  // Persistencia en el detalle del proveedor y en la sesión pública.
  const sessionAgain = await api(ctx, 'GET', '/public/form/session', { token: fillToken });
  assert.equal(sessionAgain.status, 200);
  assert.deepEqual(sessionAgain.body.answers.values, second.body.answers.values);

  const providerDetail = await api(ctx, 'GET', `/invitations/${invitation.id}`, {
    token: providerToken,
    companyId: company.id,
  });
  assert.equal(providerDetail.status, 200);
  assert.deepEqual(providerDetail.body.answers.values, second.body.answers.values);
  assert.equal(providerDetail.body.answers.formStatus, 'draft');

  // Sin token o con token de usuario normal no se puede escribir.
  const noToken = await api(ctx, 'PATCH', `/public/form/${invitation.id}/answers`, {
    payload: { values: { razonSocial: 'Sin token' } },
  });
  assert.equal(noToken.status, 401);

  const userToken = await api(ctx, 'PATCH', `/public/form/${invitation.id}/answers`, {
    token: client1Token,
    payload: { values: { razonSocial: 'Token de sesión' } },
  });
  assert.equal(userToken.status, 401);

  // El token de una invitación no sirve para otra.
  const other = await createInvitation(client2.id);
  const mismatch = await api(ctx, 'PATCH', `/public/form/${other.id}/answers`, {
    token: fillToken,
    payload: { values: { razonSocial: 'Cruzado' } },
  });
  assert.equal(mismatch.status, 403);
});

test('Fase 5: finalizar valida contra la configuración y crea el análisis', async () => {
  const invitation = await createInvitation(client1.id);
  const session = await startFillSession(invitation.id);
  const fillToken = session.token;

  const draft = await api(ctx, 'PATCH', `/public/form/${invitation.id}/answers`, {
    token: fillToken,
    payload: { values: { razonSocial: 'Empresa Demo S.A.S.' } },
  });
  assert.equal(draft.status, 200);

  // Finalizar incompleto o con errores de formato devuelve 422 con la lista.
  const invalid = await api(ctx, 'PATCH', `/public/form/${invitation.id}/answers`, {
    token: fillToken,
    payload: {
      values: {
        nit: 'letras',
        correo: 'no-es-correo',
        departamento: '00',
        municipio: '00000',
        valor: -5,
        concepto: 'Servicio',
        justificacion: 'corta',
        soporte: crypto.randomUUID(),
      },
      formStatus: 'finish',
    },
  });
  assert.equal(invalid.status, 422);
  assert.ok(Array.isArray(invalid.body.errors));
  const fields = new Set(invalid.body.errors.map((error) => error.input));
  assert.ok(fields.has('nit'));
  assert.ok(fields.has('correo'));
  assert.ok(fields.has('departamento'));
  assert.ok(fields.has('municipio'));
  assert.ok(fields.has('valor'));
  assert.ok(fields.has('justificacion'));
  assert.ok(fields.has('soporte'));

  // Sigue en borrador y no se guardó el intento fallido.
  const afterError = await api(ctx, 'GET', '/public/form/session', { token: fillToken });
  assert.equal(afterError.body.answers.formStatus, 'draft');
  assert.deepEqual(afterError.body.answers.values, { razonSocial: 'Empresa Demo S.A.S.' });

  // Sube el archivo de soporte con el token de llenado.
  const uploaded = await uploadSupport(fillToken);
  assert.equal(uploaded.status, 201);
  assert.equal(uploaded.body.kind, 'uploaded');
  assert.equal(uploaded.body.extension, 'pdf');

  const badUpload = await api(ctx, 'POST', '/public/form/files', {
    token: fillToken,
    payload: Buffer.from('no multipart'),
    headers: { 'content-type': 'application/octet-stream' },
  });
  assert.equal(badUpload.status, 415);

  // Finalización válida.
  const finished = await api(ctx, 'PATCH', `/public/form/${invitation.id}/answers`, {
    token: fillToken,
    payload: {
      values: validValues({ soporte: uploaded.body.id }),
      formStatus: 'finish',
    },
  });
  assert.equal(finished.status, 200, JSON.stringify(finished.body));
  assert.equal(finished.body.answers.formStatus, 'finish');
  assert.ok(finished.body.answers.finishedAt);
  assert.equal(finished.body.answers.values.razonSocial, 'Empresa Demo S.A.S.');
  assert.equal(finished.body.answers.values.soporte, uploaded.body.id);
  assert.equal(finished.body.analysis.uuidInvitacion, invitation.id);
  assert.equal(finished.body.analysis.status, 'pending');
  assert.ok(finished.body.analysis.dateStart);
  assert.equal(finished.body.analysis.dateEnd, null);
  assert.equal(finished.body.analysis.paidTransport, false);
  assert.ok(
    new Date(finished.body.analysis.dateStart).toDateString() === new Date().toDateString(),
    'dateStart debe ser el día en que la invitación pasa a finish'
  );

  // Tras finalizar no se admiten cambios ni subidas.
  const locked = await api(ctx, 'PATCH', `/public/form/${invitation.id}/answers`, {
    token: fillToken,
    payload: { values: { razonSocial: 'Cambio' } },
  });
  assert.equal(locked.status, 409);

  const lockedUpload = await uploadSupport(fillToken);
  assert.equal(lockedUpload.status, 409);

  // Proveedor y cliente ven las respuestas y el análisis.
  const providerDetail = await api(ctx, 'GET', `/invitations/${invitation.id}`, {
    token: providerToken,
    companyId: company.id,
  });
  assert.equal(providerDetail.status, 200);
  assert.equal(providerDetail.body.answers.formStatus, 'finish');
  assert.equal(providerDetail.body.answers.values.soporte, uploaded.body.id);
  assert.equal(providerDetail.body.analysis.status, 'pending');
  assert.equal(providerDetail.body.analysis.uuidInvitacion, invitation.id);

  const clientDetail = await api(ctx, 'GET', `/invitations/${invitation.id}`, {
    token: client1Token,
    companyId: company.id,
  });
  assert.equal(clientDetail.status, 200);
  assert.equal(clientDetail.body.answers.formStatus, 'finish');

  // La invitación aparece con formStatus y analysisStatus en el listado.
  const list = await api(ctx, 'GET', '/invitations', {
    token: providerToken,
    companyId: company.id,
  });
  const row = list.body.find((item) => item.id === invitation.id);
  assert.equal(row.formStatus, 'finish');
  assert.equal(row.analysisStatus, 'pending');

  // Evento en la bitácora.
  const logs = await api(ctx, 'GET', '/logs?action=form.finished', { token: sysAdminToken });
  assert.equal(logs.status, 200);
  assert.ok(logs.body.some((log) => log.entityId === invitation.id && log.companyId === company.id));
});

test('Fase 5: el cliente en sesión solo puede leer sus invitaciones', async () => {
  const invitation = await createInvitation(client2.id);
  const session = await startFillSession(invitation.id);
  const uploaded = await uploadSupport(session.token);
  assert.equal(uploaded.status, 201);

  const finished = await api(ctx, 'PATCH', `/public/form/${invitation.id}/answers`, {
    token: session.token,
    payload: { values: validValues({ soporte: uploaded.body.id }), formStatus: 'finish' },
  });
  assert.equal(finished.status, 200);

  const client2List = await api(ctx, 'GET', '/invitations', {
    token: client2Token,
    companyId: company.id,
  });
  assert.equal(client2List.status, 200);
  assert.ok(client2List.body.every((item) => item.userId === client2.id));
  assert.ok(client2List.body.some((item) => item.id === invitation.id));

  const client2Detail = await api(ctx, 'GET', `/invitations/${invitation.id}`, {
    token: client2Token,
    companyId: company.id,
  });
  assert.equal(client2Detail.status, 200);
  assert.equal(client2Detail.body.answers.formStatus, 'finish');

  // Otro cliente no puede verla.
  const forbidden = await api(ctx, 'GET', `/invitations/${invitation.id}`, {
    token: client1Token,
    companyId: company.id,
  });
  assert.equal(forbidden.status, 403);

  // El cliente no puede crear invitaciones.
  const create = await api(ctx, 'POST', '/invitations', {
    token: client2Token,
    companyId: company.id,
    payload: { userId: client2.id, typeForm: formId },
  });
  assert.equal(create.status, 403);
});
