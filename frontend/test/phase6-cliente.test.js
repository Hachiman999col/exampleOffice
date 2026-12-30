import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  installBrowserGlobals,
  jsonResponse,
  mockFetch,
  startModuleServer,
} from './helpers.js';

const INVITATION_ID = '44444444-4444-4444-8444-444444444444';
const FORM_ID = '22222222-2222-4222-8222-222222222222';
const CLIENT_ID = '33333333-3333-4333-8333-333333333333';

const FORM = {
  id: FORM_ID,
  name: 'Datos empresa y cuenta de cobro',
  logName: 'datos_empresa_cuenta_cobro',
  userId: 'u-1',
  lastUpdate: '',
  active: true,
  expirationDate: null,
  status: 'active',
  dateCreated: '',
  sections: [
    {
      id: 's-1',
      name: 'Datos generales',
      logName: 'datos_generales',
      codeSection: 'S1',
      description: null,
      formId: FORM_ID,
      order: 1,
      lastUpdate: '',
      active: true,
      dateCreated: '',
      inputs: [
        {
          id: 'i-1',
          name: 'banco',
          label: 'Banco',
          description: null,
          type: 'text',
          optionParam: null,
          active: true,
          requiered: true,
          hiddenValidationName: null,
          nameValidations: [],
          sectionId: 's-1',
          order: 1,
          lastUpdate: '',
          dateCreated: '',
        },
      ],
    },
  ],
};

const ITEM = {
  id: INVITATION_ID,
  userId: CLIENT_ID,
  typeForm: FORM_ID,
  createdBy: 'u-provider',
  active: true,
  lastUpdate: '',
  dateCreated: '2026-12-28T10:00:00Z',
  url: `/form/${INVITATION_ID}`,
  user: { id: CLIENT_ID, name: 'Carla', lastName: 'Cliente', email: 'carla@test.local', typeDocument: 'CC', document: '1', active: true },
  formStatus: 'finish',
  analysisStatus: 'pending',
};

const DETAIL = {
  id: INVITATION_ID,
  userId: CLIENT_ID,
  typeForm: FORM_ID,
  createdBy: 'u-provider',
  active: true,
  lastUpdate: '2026-12-28T11:00:00Z',
  dateCreated: '2026-12-28T10:00:00Z',
  url: `/form/${INVITATION_ID}`,
  user: ITEM.user,
  form: FORM,
  answers: {
    invitationId: INVITATION_ID,
    values: { banco: 'Banco X' },
    formStatus: 'finish',
    finishedAt: '2026-12-28T11:00:00Z',
    lastUpdate: '2026-12-28T11:00:00Z',
    dateCreated: '2026-12-28T10:05:00Z',
  },
  analysis: { id: 'a-1', uuidInvitacion: INVITATION_ID, status: 'pending', dateStart: '', dateEnd: null, theme: null, observation: null, paidTransport: false, lastUpdate: '', dateCreated: '' },
};

let app;
let listMethods;
let detailMethods;
let clienteApi;
let config;
let routes;
let env;
let fetchMock;

before(async () => {
  env = installBrowserGlobals();
  app = await startModuleServer();
  listMethods = await app.load('pages/private/my-invitations-page/methods.ts');
  detailMethods = await app.load('pages/private/my-invitation-detail-page/methods.ts');
  clienteApi = await app.load('shared/core/api/cliente/index.ts');
  config = await app.load('shared/core/api/config.ts');
  routes = await app.load('shared/core/configs/routes.ts');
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

test('rutas del cliente solo incluyen mis invitaciones y su detalle', () => {
  const layout = routes.ROUTES.find((route) => route.path === '/');
  assert.ok(layout);
  const mine = layout.children.find((route) => route.tag === 'my-invitations-page');
  const detail = layout.children.find((route) => route.tag === 'my-invitation-detail-page');
  assert.equal(mine.path, '/my-invitations');
  assert.deepEqual(mine.roles, ['cliente']);
  assert.equal(detail.path, '/my-invitations/:id');
  assert.deepEqual(detail.roles, ['cliente']);
});

test('arma filas de mis invitaciones con códigos cortos', () => {
  const row = listMethods.mapMyInvitationRow(ITEM);
  assert.equal(row.invitationCode, '44444444…');
  assert.equal(row.formCode, '22222222…');
  assert.equal(row.formStatus, 'finish');
  assert.equal(row.analysisStatus, 'pending');
  assert.equal(listMethods.shortUuid('abc', 8), 'abc');
  assert.equal(listMethods.shortUuid('123456789', 4), '1234…');
});

test('resumen de la invitación del cliente muestra estados y fechas', () => {
  const meta = detailMethods.invitationMeta(DETAIL);
  const byLabel = Object.fromEntries(meta.map((item) => [item.label, item.value]));
  assert.equal(byLabel['Formulario'], FORM.name);
  assert.equal(byLabel['Estado del formulario'], 'Finalizado');
  assert.equal(byLabel['Estado del análisis'], 'Pendiente');
  assert.ok(byLabel['Fecha de creación']);
  assert.ok(byLabel['Finalizado el']);
  assert.ok(byLabel['Última actualización']);

  const draft = {
    ...DETAIL,
    lastUpdate: '',
    answers: { ...DETAIL.answers, formStatus: 'draft', finishedAt: null },
    analysis: null,
  };
  const draftLabels = detailMethods.invitationMeta(draft).map((item) => item.label);
  assert.equal(draftLabels.includes('Finalizado el'), false);
  assert.equal(draftLabels.includes('Última actualización'), false);
  const draftMap = Object.fromEntries(detailMethods.invitationMeta(draft).map((item) => [item.label, item.value]));
  assert.equal(draftMap['Estado del formulario'], 'Borrador');
  assert.equal(draftMap['Estado del análisis'], '—');
  assert.equal(detailMethods.answersNotice(draft), 'El formulario está en borrador; las respuestas pueden cambiar hasta que se envíe.');
  assert.equal(detailMethods.answersNotice(DETAIL), 'Respuestas enviadas del formulario.');
  assert.equal(
    detailMethods.answersNotice({ ...DETAIL, answers: { ...DETAIL.answers, formStatus: 'draft' } }),
    'El formulario está en borrador; las respuestas pueden cambiar hasta que se envíe.',
  );
  assert.equal(
    detailMethods.answersNotice({ ...DETAIL, answers: null }),
    'Aún no hay respuestas registradas.',
  );
});

test('traduce errores de acceso del cliente', () => {
  assert.equal(detailMethods.detailErrorMessage(new config.ApiError('x', 403)), 'No tienes acceso a esta invitación.');
  assert.equal(detailMethods.detailErrorMessage(new config.ApiError('x', 404)), 'La invitación no existe.');
  assert.equal(detailMethods.detailErrorMessage(new config.ApiError('Falla servidor', 500)), 'Falla servidor');
  assert.equal(detailMethods.detailErrorMessage(new Error('Red')), 'Red');
  assert.equal(detailMethods.detailErrorMessage(null), 'No se pudo cargar la invitación.');
});

test('API del cliente lista solo sus invitaciones y obtiene el detalle con empresa activa', async () => {
  config.setSessionToken('client-token');
  config.setActiveCompanyId('company-1');
  fetchMock = mockFetch((call) => {
    if (call.url === `/api/invitations/${INVITATION_ID}`) return jsonResponse(DETAIL);
    return jsonResponse([ITEM]);
  });

  const listed = await clienteApi.listMyInvitations({ limit: 200 });
  const detail = await clienteApi.getMyInvitation(INVITATION_ID);

  assert.equal(listed.length, 1);
  assert.equal(detail.form.name, FORM.name);
  assert.equal(fetchMock.calls[0].url, '/api/invitations?limit=200');
  assert.equal(fetchMock.calls[0].headers.Authorization, 'Bearer client-token');
  assert.equal(fetchMock.calls[0].headers['x-company-id'], 'company-1');
  assert.equal(fetchMock.calls[1].url, `/api/invitations/${INVITATION_ID}`);
});

test('detalle de invitación ajena responde 403 como ApiError', async () => {
  config.setSessionToken('client-token');
  config.setActiveCompanyId('company-1');
  fetchMock = mockFetch(() =>
    jsonResponse({ statusCode: 403, error: 'Forbidden', message: 'No autorizado' }, 403),
  );
  await assert.rejects(
    () => clienteApi.getMyInvitation(INVITATION_ID),
    (error) => error instanceof config.ApiError && error.status === 403,
  );
});
