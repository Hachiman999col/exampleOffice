import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import {
  api,
  backendRoot,
  login,
  multipartFile,
  startTestApp,
  uniqueDocument,
  uniqueEmail,
  uniqueValue,
} from './helpers.js';

const execFileAsync = promisify(execFile);

let ctx;
let sysAdmin;
let sysAdminToken;
let company;
let administrador;
let proveedor;
let cliente;

const PDF_CONTENT = Buffer.from('%PDF-1.4\nflujo completo\n%%EOF\n');

before(async () => {
  ctx = await startTestApp();

  const email = uniqueEmail('flujo_admin');
  await execFileAsync(
    process.execPath,
    [
      'src/cli/create-admin.js',
      '--email',
      email,
      '--password',
      'Password123',
      '--document',
      uniqueDocument(),
      '--name',
      'Admin',
      '--lastName',
      'Sistema',
    ],
    { cwd: backendRoot, env: { ...process.env } }
  );

  const session = await login(ctx, email, 'Password123');
  sysAdmin = session.user;
  sysAdminToken = session.token;
});

after(async () => {
  await ctx?.stop();
});

test('Fase 7: flujo completo de 6 pasos por HTTP', async () => {
  // Paso 1: el admin del sistema crea la compañía.
  const slug = uniqueValue('flujo').replace(/[^a-z0-9_]/g, '');
  const companyRes = await api(ctx, 'POST', '/companies', {
    token: sysAdminToken,
    payload: {
      name: 'Empresa Flujo',
      slug,
      legalName: 'Empresa Flujo S.A.S.',
      nit: '901234567-8',
    },
  });
  assert.equal(companyRes.status, 201, JSON.stringify(companyRes.body));
  company = companyRes.body;
  assert.equal(company.legalName, 'Empresa Flujo S.A.S.');

  // Paso 2: asigna 3 usuarios (Administrador, proveedor, cliente).
  const password = 'Password123';
  const usersToCreate = [
    { name: 'Alicia', lastName: 'Administradora', Rol: 'Administrador', email: uniqueEmail('flujo_administrador') },
    { name: 'Pablo', lastName: 'Proveedor', Rol: 'proveedor', email: uniqueEmail('flujo_proveedor') },
    { name: 'Carla', lastName: 'Cliente', Rol: 'cliente', email: uniqueEmail('flujo_cliente') },
  ];

  const createdUsers = {};
  for (const userData of usersToCreate) {
    const res = await api(ctx, 'POST', '/users', {
      token: sysAdminToken,
      payload: {
        ...userData,
        typeDocument: 'CC',
        document: uniqueDocument(),
        password,
        companies: [company.id],
      },
    });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    createdUsers[userData.Rol] = { ...res.body, password };
  }

  administrador = createdUsers.Administrador;
  proveedor = createdUsers.proveedor;
  cliente = createdUsers.cliente;

  const setResponsible = await api(ctx, 'PATCH', `/companies/${company.id}`, {
    token: sysAdminToken,
    payload: { mainResponsible: administrador.id },
  });
  assert.equal(setResponsible.status, 200);
  assert.equal(setResponsible.body.mainResponsible, administrador.id);

  // Paso 3: el Administrador llena información legal y revisa navegación/permisos.
  const adminSession = await login(ctx, administrador.email, password);
  const adminToken = adminSession.token;
  assert.equal(adminSession.user.Rol, 'Administrador');
  assert.deepEqual(adminSession.user.companies.map((item) => item.id), [company.id]);

  const adminNav = await api(ctx, 'GET', '/navigation', { token: adminToken });
  assert.equal(adminNav.status, 200);
  assert.deepEqual(
    adminNav.body.map((item) => item.route).sort(),
    ['/company-params', '/forms', '/legal-info', '/navigation']
  );

  const menuReview = await api(ctx, 'GET', '/menu', { token: adminToken });
  assert.equal(menuReview.status, 200);
  const permissionsReview = await api(ctx, 'GET', '/menu-permissions', { token: adminToken });
  assert.equal(permissionsReview.status, 200);
  assert.ok(permissionsReview.body.length > 0);

  const legalFileForm = multipartFile({
    filename: 'camara_comercio.pdf',
    contentType: 'application/pdf',
    content: PDF_CONTENT,
  });
  const legalFile = await api(ctx, 'POST', '/files', {
    token: adminToken,
    companyId: company.id,
    payload: legalFileForm.payload,
    headers: legalFileForm.headers,
  });
  assert.equal(legalFile.status, 201);

  const legalInfo = await api(ctx, 'POST', '/legal-info', {
    token: adminToken,
    companyId: company.id,
    payload: {
      name: 'Documentos legales',
      title: 'Información legal de la empresa',
      content: 'Datos legales y autorizaciones.',
      links: [{ label: 'Cámara de comercio', url: 'https://example.com/camara' }],
      file: legalFile.body.id,
    },
  });
  assert.equal(legalInfo.status, 201, JSON.stringify(legalInfo.body));
  assert.equal(legalInfo.body.file, legalFile.body.id);

  // Paso 4: el proveedor crea una invitación con el formulario de ejemplo.
  const providerSession = await login(ctx, proveedor.email, password);
  const providerToken = providerSession.token;
  assert.equal(providerSession.user.Rol, 'proveedor');

  const providerNav = await api(ctx, 'GET', '/navigation', { token: providerToken });
  assert.deepEqual(providerNav.body.map((item) => item.route).sort(), ['/analysis', '/invitations']);

  const forms = await api(ctx, 'GET', '/forms', { token: providerToken, companyId: company.id });
  assert.equal(forms.status, 200);
  const exampleForm = forms.body.find((form) => form.logName === 'datos_empresa_cuenta_cobro');
  assert.ok(exampleForm, 'la empresa nueva debe tener el formulario de ejemplo');

  const formTree = await api(ctx, 'GET', `/forms/${exampleForm.id}`, {
    token: providerToken,
    companyId: company.id,
  });
  assert.equal(formTree.body.sections.length, 2);

  const invitationRes = await api(ctx, 'POST', '/invitations', {
    token: providerToken,
    companyId: company.id,
    payload: { userId: cliente.id, typeForm: exampleForm.id },
  });
  assert.equal(invitationRes.status, 201, JSON.stringify(invitationRes.body));
  const invitation = invitationRes.body;
  assert.equal(invitation.url, `/form/${invitation.id}`);
  assert.match(invitation.otp, /^\d{6}$/);

  // Paso 5: el cliente diligencia el formulario público con OTP.
  const otpRes = await api(ctx, 'POST', `/public/form/${invitation.id}/otp`);
  assert.equal(otpRes.status, 200);
  const verify = await api(ctx, 'POST', `/public/form/${invitation.id}/verify-otp`, {
    payload: { otp: otpRes.body.otp },
  });
  assert.equal(verify.status, 200);
  assert.equal(verify.body.user.id, cliente.id);
  assert.equal(verify.body.form.sections.length, 2);
  const fillToken = verify.body.token;

  // Avance parcial por secciones sin completar obligatorios.
  const sectionOne = await api(ctx, 'PATCH', `/public/form/${invitation.id}/answers`, {
    token: fillToken,
    payload: {
      values: {
        razonSocial: 'Empresa Flujo S.A.S.',
        nit: '901234567-8',
        correo: 'contacto@empresaflujo.test',
        departamento: '05',
        municipio: '05001',
      },
    },
  });
  assert.equal(sectionOne.status, 200, JSON.stringify(sectionOne.body));
  assert.equal(sectionOne.body.answers.formStatus, 'draft');

  const sectionTwo = await api(ctx, 'PATCH', `/public/form/${invitation.id}/answers`, {
    token: fillToken,
    payload: {
      values: {
        valor: 250000,
        concepto: 'Consultoría',
        justificacion: 'Servicios de consultoría prestados en el mes.',
      },
    },
  });
  assert.equal(sectionTwo.status, 200);
  assert.equal(sectionTwo.body.answers.formStatus, 'draft');
  assert.equal(sectionTwo.body.answers.values.razonSocial, 'Empresa Flujo S.A.S.');

  const supportForm = multipartFile({
    filename: 'soporte.pdf',
    contentType: 'application/pdf',
    content: PDF_CONTENT,
  });
  const support = await api(ctx, 'POST', '/public/form/files', {
    token: fillToken,
    payload: supportForm.payload,
    headers: supportForm.headers,
  });
  assert.equal(support.status, 201);

  const finished = await api(ctx, 'PATCH', `/public/form/${invitation.id}/answers`, {
    token: fillToken,
    payload: {
      values: { soporte: support.body.id },
      formStatus: 'finish',
    },
  });
  assert.equal(finished.status, 200, JSON.stringify(finished.body));
  assert.equal(finished.body.answers.formStatus, 'finish');
  assert.equal(finished.body.analysis.status, 'pending');
  assert.ok(finished.body.analysis.dateStart);

  // El cliente sale y vuelve a entrar con usuario y contraseña.
  const clientSession = await login(ctx, cliente.email, password);
  const clientToken = clientSession.token;
  assert.equal(clientSession.user.Rol, 'cliente');

  const clientNav = await api(ctx, 'GET', '/navigation', { token: clientToken });
  assert.deepEqual(clientNav.body.map((item) => item.route), ['/my-invitations']);

  const clientInvitations = await api(ctx, 'GET', '/invitations', {
    token: clientToken,
    companyId: company.id,
  });
  assert.equal(clientInvitations.status, 200);
  assert.equal(clientInvitations.body.length, 1);
  assert.equal(clientInvitations.body[0].id, invitation.id);

  const clientInvitationDetail = await api(ctx, 'GET', `/invitations/${invitation.id}`, {
    token: clientToken,
    companyId: company.id,
  });
  assert.equal(clientInvitationDetail.status, 200);
  assert.equal(clientInvitationDetail.body.answers.formStatus, 'finish');
  assert.equal(clientInvitationDetail.body.answers.values.soporte, support.body.id);
  assert.equal(clientInvitationDetail.body.analysis.status, 'pending');
  assert.ok(clientInvitationDetail.body.analysis.dateStart);

  // Paso 6: el proveedor entra a la invitación y completa el análisis.
  const providerDetail = await api(ctx, 'GET', `/invitations/${invitation.id}`, {
    token: providerToken,
    companyId: company.id,
  });
  assert.equal(providerDetail.status, 200);
  assert.equal(providerDetail.body.answers.formStatus, 'finish');
  assert.equal(providerDetail.body.answers.values.valor, 250000);
  assert.equal(providerDetail.body.answers.values.justificacion, 'Servicios de consultoría prestados en el mes.');

  const analysisList = await api(ctx, 'GET', `/analysis?uuidInvitacion=${invitation.id}`, {
    token: providerToken,
    companyId: company.id,
  });
  assert.equal(analysisList.status, 200);
  assert.equal(analysisList.body.length, 1);
  const analysisId = analysisList.body[0].id;

  const inProgress = await api(ctx, 'PATCH', `/analysis/${analysisId}`, {
    token: providerToken,
    companyId: company.id,
    payload: {
      status: 'in_progress',
      theme: 'Verificación de cuenta de cobro',
      observation: 'Soporte revisado.',
      paidTransport: true,
    },
  });
  assert.equal(inProgress.status, 200);
  assert.equal(inProgress.body.dateEnd, null);

  const closed = await api(ctx, 'PATCH', `/analysis/${analysisId}`, {
    token: providerToken,
    companyId: company.id,
    payload: { status: 'finish', observation: 'Cobro aprobado.' },
  });
  assert.equal(closed.status, 200);
  assert.equal(closed.body.status, 'finish');
  assert.ok(closed.body.dateEnd);

  // El cliente ve el análisis cerrado en su invitación.
  const clientAfter = await api(ctx, 'GET', `/invitations/${invitation.id}`, {
    token: clientToken,
    companyId: company.id,
  });
  assert.equal(clientAfter.status, 200);
  assert.equal(clientAfter.body.analysis.status, 'finish');
  assert.ok(clientAfter.body.analysis.dateEnd);

  // El admin del sistema ve solo sus tres apartados y la bitácora completa.
  const sysNav = await api(ctx, 'GET', '/navigation', { token: sysAdminToken });
  assert.deepEqual(sysNav.body.map((item) => item.route).sort(), ['/companies', '/logs', '/users']);

  const logs = await api(ctx, 'GET', `/logs?companyId=${company.id}&limit=200`, {
    token: sysAdminToken,
  });
  assert.equal(logs.status, 200);
  const actions = new Set(logs.body.map((log) => log.action));
  for (const expected of [
    'company.created',
    'user.created',
    'company.updated',
    'legalInfo.created',
    'invitation.created',
    'form.finished',
    'analysis.finished',
  ]) {
    assert.ok(actions.has(expected), `debe registrar ${expected} en la bitácora`);
  }
});
