import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  installBrowserGlobals,
  jsonResponse,
  mockFetch,
  startModuleServer,
} from './helpers.js';

const FORM_ID = '22222222-2222-4222-8222-222222222222';
const CLIENT_ID = '33333333-3333-4333-8333-333333333333';
const INVITATION_ID = '44444444-4444-4444-8444-444444444444';

const FORM = {
  id: FORM_ID,
  name: 'Datos empresa y cuenta de cobro',
  logName: 'datos_empresa_cuenta_cobro',
  active: true,
  userId: 'u-1',
  status: 'active',
  expirationDate: null,
  dateCreated: '',
  lastUpdate: '',
};

let app;
let methods;
let proveedorApi;
let clienteApi;
let config;
let env;
let fetchMock;

before(async () => {
  env = installBrowserGlobals();
  app = await startModuleServer();
  config = await app.load('shared/core/api/config.ts');
  proveedorApi = await app.load('shared/core/api/proveedor/index.ts');
  clienteApi = await app.load('shared/core/api/cliente/index.ts');
  methods = await app.load('pages/private/invitations-page/methods.ts');
});

after(async () => {
  await app?.close();
  env?.cleanup();
});

beforeEach(() => {
  fetchMock?.restore();
  fetchMock = null;
  env.localStorage.clear();
  env.sessionStorage.clear();
});

test('preselecciona el formulario de ejemplo activo', () => {
  const other = { ...FORM, id: 'f-other', name: 'Otro', logName: 'otro', active: true };
  const inactiveExample = { ...FORM, id: 'f-inactive', logName: 'datos_empresa_cuenta_cobro', active: false };
  assert.equal(methods.selectDefaultForm([other, inactiveExample, FORM]).id, FORM_ID);
  assert.equal(methods.selectDefaultForm([other]).id, 'f-other');
  assert.equal(methods.selectDefaultForm([]), null);
});

test('campos de invitación preseleccionan el formulario y piden UUID', () => {
  const { fields, defaultValues } = methods.buildInvitationFields([FORM]);
  assert.deepEqual(defaultValues, { typeForm: FORM_ID, userId: '' });
  assert.deepEqual(
    fields.map((field) => field.name),
    ['typeForm', 'userId'],
  );
  assert.deepEqual(fields[0].options, [{ value: FORM_ID, label: FORM.name }]);
});

test('crear invitación valida formulario y UUID del cliente', () => {
  assert.deepEqual(methods.buildCreateInvitationPayload({}), {
    ok: false,
    error: 'Selecciona un formulario.',
  });
  assert.equal(
    methods.buildCreateInvitationPayload({ typeForm: FORM_ID, userId: '' }).ok,
    false,
  );
  assert.equal(
    methods.buildCreateInvitationPayload({ typeForm: FORM_ID, userId: 'no-uuid' }).error,
    'El UUID del cliente no es válido.',
  );
  assert.deepEqual(
    methods.buildCreateInvitationPayload({ typeForm: FORM_ID, userId: ` ${CLIENT_ID} ` }),
    { ok: true, payload: { userId: CLIENT_ID, typeForm: FORM_ID } },
  );
});

test('arma fila con nombre de formulario y cliente', () => {
  const row = methods.mapInvitationRow(
    {
      id: INVITATION_ID,
      userId: CLIENT_ID,
      typeForm: FORM_ID,
      createdBy: 'u-2',
      active: true,
      lastUpdate: '',
      dateCreated: '2026-12-28T10:00:00Z',
      url: `/form/${INVITATION_ID}`,
      user: {
        id: CLIENT_ID,
        name: 'Carla',
        lastName: 'Cliente',
        email: 'carla@test.local',
        typeDocument: 'CC',
        document: '1',
        active: true,
      },
      formStatus: 'draft',
      analysisStatus: 'pending',
    },
    [FORM],
  );
  assert.equal(row.formName, FORM.name);
  assert.equal(row.clientLabel, 'Carla Cliente');
  assert.equal(methods.formStatusLabel('draft'), 'Borrador');
  assert.equal(methods.formStatusLabel('finish'), 'Finalizado');
  assert.equal(methods.formStatusLabel(null), 'Sin diligenciar');
  assert.equal(methods.analysisStatusLabel('in_progress'), 'En progreso');
  assert.equal(methods.analysisStatusLabel(null), '—');
});

test('arma el enlace público y los resultados de OTP', () => {
  assert.equal(
    methods.buildPublicFormUrl('http://localhost:5173', `/form/${INVITATION_ID}`),
    `http://localhost:5173/form/${INVITATION_ID}`,
  );
  assert.equal(
    methods.buildPublicFormUrl('http://localhost:5173/', 'form/abc'),
    'http://localhost:5173/form/abc',
  );
  assert.equal(methods.buildPublicFormUrl('http://x', 'https://otro/form/a'), 'https://otro/form/a');

  assert.deepEqual(
    methods.resultFromCreated({
      id: INVITATION_ID,
      url: `/form/${INVITATION_ID}`,
      otp: '123456',
      otpExpiresAt: '2026-12-28T12:00:00Z',
    }),
    {
      invitationId: INVITATION_ID,
      url: `/form/${INVITATION_ID}`,
      otp: '123456',
      expiresAt: '2026-12-28T12:00:00Z',
    },
  );
  assert.deepEqual(
    methods.resultFromResend({
      invitationId: INVITATION_ID,
      url: `/form/${INVITATION_ID}`,
      otp: '654321',
      expiresAt: '2026-12-28T13:00:00Z',
    }),
    {
      invitationId: INVITATION_ID,
      url: `/form/${INVITATION_ID}`,
      otp: '654321',
      expiresAt: '2026-12-28T13:00:00Z',
    },
  );
});

test('API del proveedor crea invitación y regenera OTP con empresa activa', async () => {
  config.setSessionToken('provider-token');
  config.setActiveCompanyId('company-1');
  fetchMock = mockFetch((call) => {
    if (call.url.endsWith('/otp')) {
      return jsonResponse({
        invitationId: INVITATION_ID,
        url: `/form/${INVITATION_ID}`,
        otp: '654321',
        expiresAt: '2026-12-28T13:00:00Z',
      });
    }
    if (call.method === 'GET' && call.url.startsWith('/api/invitations')) return jsonResponse([]);
    if (call.method === 'GET' && call.url === '/api/forms') return jsonResponse([FORM]);
    if (call.method === 'GET' && call.url === `/api/forms/${FORM_ID}`) return jsonResponse({ ...FORM, sections: [] });
    return jsonResponse(
      {
        id: INVITATION_ID,
        userId: CLIENT_ID,
        typeForm: FORM_ID,
        createdBy: 'u-2',
        active: true,
        lastUpdate: '',
        dateCreated: '',
        url: `/form/${INVITATION_ID}`,
        otp: '123456',
        otpExpiresAt: '2026-12-28T12:00:00Z',
      },
      201,
    );
  });

  const invitation = await proveedorApi.createInvitation({ userId: CLIENT_ID, typeForm: FORM_ID });
  await proveedorApi.resendInvitationOtp(INVITATION_ID);
  await proveedorApi.listInvitations({ limit: 500 });
  await proveedorApi.listForms();
  await proveedorApi.getForm(FORM_ID);

  assert.equal(invitation.otp, '123456');
  assert.equal(fetchMock.calls[0].method, 'POST');
  assert.equal(fetchMock.calls[0].url, '/api/invitations');
  assert.equal(fetchMock.calls[0].headers['x-company-id'], 'company-1');
  assert.equal(fetchMock.calls[0].headers.Authorization, 'Bearer provider-token');
  assert.equal(fetchMock.calls[1].url, `/api/invitations/${INVITATION_ID}/otp`);
  assert.equal(fetchMock.calls[1].method, 'POST');
  assert.equal(fetchMock.calls[2].url, '/api/invitations?limit=500');
});

test('el índice del cliente no expone usuarios ni creación de invitaciones', () => {
  assert.equal(clienteApi.createInvitation, undefined);
  assert.equal(clienteApi.listUsers, undefined);
  assert.equal(clienteApi.createUser, undefined);
  assert.equal(clienteApi.listForms, undefined);
  assert.equal(typeof clienteApi.listMyInvitations, 'function');
  assert.equal(typeof clienteApi.getMyInvitation, 'function');
  assert.equal(typeof clienteApi.getMe, 'function');
  assert.equal(typeof clienteApi.getNavigation, 'function');
});
