import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  installBrowserGlobals,
  jsonResponse,
  mockFetch,
  startModuleServer,
} from './helpers.js';

const INVITATION_ID = '44444444-4444-4444-8444-444444444444';
const ANALYSIS_ID = '55555555-5555-4555-8555-555555555555';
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

const ANALYSIS = {
  id: ANALYSIS_ID,
  uuidInvitacion: INVITATION_ID,
  status: 'pending',
  dateStart: '2026-12-28T11:00:00Z',
  dateEnd: null,
  theme: null,
  observation: null,
  paidTransport: false,
  lastUpdate: '2026-12-28T11:00:00Z',
  dateCreated: '2026-12-28T11:00:00Z',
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
  user: { id: CLIENT_ID, name: 'Carla', lastName: 'Cliente', email: 'carla@test.local', typeDocument: 'CC', document: '1', active: true },
  form: FORM,
  answers: {
    invitationId: INVITATION_ID,
    values: { banco: 'Banco X' },
    formStatus: 'finish',
    finishedAt: '2026-12-28T11:00:00Z',
    lastUpdate: '2026-12-28T11:00:00Z',
    dateCreated: '2026-12-28T10:05:00Z',
  },
  analysis: ANALYSIS,
};

let app;
let detailMethods;
let analysisMethods;
let proveedorApi;
let config;
let routes;
let router;
let env;
let fetchMock;

before(async () => {
  env = installBrowserGlobals();
  app = await startModuleServer();
  detailMethods = await app.load('pages/private/invitation-detail-page/methods.ts');
  analysisMethods = await app.load('pages/private/analysis-page/methods.ts');
  proveedorApi = await app.load('shared/core/api/proveedor/index.ts');
  config = await app.load('shared/core/api/config.ts');
  routes = await app.load('shared/core/configs/routes.ts');
  router = await app.load('shared/context/router.ts');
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

test('rutas del proveedor: invitaciones, detalle y análisis', () => {
  const list = router.matchRoutes('/invitations', routes.ROUTES);
  assert.equal(list.at(-1).route.tag, 'invitations-page');
  const detail = router.matchRoutes(`/invitations/${INVITATION_ID}`, routes.ROUTES);
  assert.equal(detail.at(-1).route.tag, 'invitation-detail-page');
  assert.deepEqual(detail.at(-1).roles, ['proveedor']);
  assert.equal(detail.at(-1).params.id, INVITATION_ID);
  const analysis = router.matchRoutes('/analysis', routes.ROUTES);
  assert.equal(analysis.at(-1).route.tag, 'analysis-page');
  assert.deepEqual(analysis.at(-1).roles, ['proveedor']);
});

test('campos y valores iniciales del panel de análisis', () => {
  const fields = detailMethods.buildAnalysisFields();
  assert.deepEqual(fields.map((field) => field.name), ['theme', 'observation', 'paidTransport']);
  const byName = Object.fromEntries(fields.map((field) => [field.name, field]));
  assert.equal(byName.theme.type, 'text');
  assert.equal(byName.theme.maxLength, 300);
  assert.equal(byName.observation.type, 'textarea');
  assert.equal(byName.paidTransport.type, 'checkbox');

  assert.deepEqual(detailMethods.analysisDefaultValues(null), {
    theme: '',
    observation: '',
    paidTransport: false,
  });
  assert.deepEqual(
    detailMethods.analysisDefaultValues({
      ...ANALYSIS,
      theme: 'Tema',
      observation: 'Obs',
      paidTransport: true,
    }),
    { theme: 'Tema', observation: 'Obs', paidTransport: true },
  );
});

test('payload de análisis guarda avance o cierra según el modo', () => {
  assert.deepEqual(detailMethods.buildAnalysisPayload({}, 'save'), {
    ok: true,
    payload: { status: 'in_progress', theme: null, observation: null, paidTransport: false },
  });
  assert.deepEqual(
    detailMethods.buildAnalysisPayload(
      { theme: '  Tema  ', observation: '  Detalle  ', paidTransport: true },
      'finish',
    ),
    {
      ok: true,
      payload: { status: 'finish', theme: 'Tema', observation: 'Detalle', paidTransport: true },
    },
  );
  assert.equal(
    detailMethods.buildAnalysisPayload({ theme: 'x'.repeat(301) }, 'save').error,
    'El tema no puede superar 300 caracteres.',
  );
  assert.equal(
    detailMethods.buildAnalysisPayload({ observation: 'x'.repeat(5001) }, 'save').error,
    'La observación no puede superar 5000 caracteres.',
  );
});

test('solo permite cerrar análisis con formulario finalizado y análisis abierto', () => {
  assert.equal(detailMethods.canFinishAnalysis(DETAIL), true);
  assert.equal(
    detailMethods.canFinishAnalysis({ ...DETAIL, answers: { ...DETAIL.answers, formStatus: 'draft' } }),
    false,
  );
  assert.equal(
    detailMethods.canFinishAnalysis({ ...DETAIL, analysis: { ...ANALYSIS, status: 'finish' } }),
    false,
  );
  assert.equal(detailMethods.canFinishAnalysis({ ...DETAIL, analysis: null }), false);
  assert.equal(detailMethods.isAnalysisFinished({ ...ANALYSIS, status: 'finish' }), true);
  assert.equal(detailMethods.isAnalysisFinished(ANALYSIS), false);
  assert.equal(detailMethods.isAnalysisFinished(null), false);
});

test('traduce errores del análisis y de la invitación', () => {
  assert.equal(detailMethods.analysisErrorMessage(new config.ApiError('x', 404)), 'Análisis no encontrado.');
  assert.equal(
    detailMethods.analysisErrorMessage(new config.ApiError('Formulario pendiente', 409)),
    'Formulario pendiente',
  );
  assert.equal(
    detailMethods.analysisErrorMessage(new config.ApiError('', 409)),
    'No se puede cerrar el análisis si el formulario no está finalizado.',
  );
  assert.equal(detailMethods.analysisErrorMessage(new config.ApiError('Falla', 500)), 'Falla');
  assert.equal(detailMethods.invitationErrorMessage(new config.ApiError('x', 403)), 'No tienes acceso a esta invitación.');
  assert.equal(detailMethods.invitationErrorMessage(new config.ApiError('x', 404)), 'La invitación no existe.');
  assert.equal(detailMethods.invitationErrorMessage(null), 'No se pudo cargar la invitación.');
});

test('resumen de invitación y aviso de respuestas para el proveedor', () => {
  const meta = Object.fromEntries(
    detailMethods.invitationMeta(DETAIL).map((item) => [item.label, item.value]),
  );
  assert.equal(meta['Cliente'], 'Carla Cliente');
  assert.equal(meta['Formulario'], FORM.name);
  assert.equal(meta['Estado del formulario'], 'Finalizado');
  assert.equal(meta['Estado del análisis'], 'Pendiente');
  assert.ok(meta['Fecha de creación']);
  assert.ok(meta['Finalizado el']);

  const pending = {
    ...DETAIL,
    analysis: null,
    answers: { ...DETAIL.answers, formStatus: 'draft', finishedAt: null },
  };
  const pendingMeta = Object.fromEntries(
    detailMethods.invitationMeta(pending).map((item) => [item.label, item.value]),
  );
  assert.equal(pendingMeta['Estado del análisis'], '—');
  assert.equal('Finalizado el' in pendingMeta, false);
  assert.equal(detailMethods.answersNotice(DETAIL), 'Respuestas enviadas por el cliente.');
  assert.equal(
    detailMethods.answersNotice(pending),
    'El formulario está en borrador; el cliente aún no lo ha finalizado.',
  );
  assert.equal(
    detailMethods.answersNotice({ ...DETAIL, answers: null }),
    'Aún no hay respuestas registradas.',
  );
});

test('arma filas de la lista de análisis', () => {
  const row = analysisMethods.mapAnalysisRow({
    ...ANALYSIS,
    theme: 'Tema X',
    paidTransport: true,
  });
  assert.equal(row.invitationCode, '44444444…');
  assert.equal(row.themeLabel, 'Tema X');
  assert.equal(row.paidTransportLabel, 'Sí');
  const empty = analysisMethods.mapAnalysisRow({ ...ANALYSIS, theme: '   ' });
  assert.equal(empty.themeLabel, '—');
  assert.equal(empty.paidTransportLabel, 'No');
});

test('API del proveedor actualiza análisis y lista con filtros y empresa activa', async () => {
  config.setSessionToken('provider-token');
  config.setActiveCompanyId('company-1');
  fetchMock = mockFetch((call) => {
    if (call.url.startsWith('/api/analysis?')) return jsonResponse([ANALYSIS]);
    if (call.url === `/api/analysis/${ANALYSIS_ID}` && call.method === 'PATCH') {
      return jsonResponse({
        ...ANALYSIS,
        status: 'in_progress',
        theme: 'Tema',
        observation: 'Obs',
        paidTransport: true,
      });
    }
    if (call.url === `/api/invitations/${INVITATION_ID}`) return jsonResponse(DETAIL);
    return jsonResponse({}, 404);
  });

  const listed = await proveedorApi.listAnalysis({ limit: 200, status: 'pending', paidTransport: true });
  const updated = await proveedorApi.updateAnalysis(ANALYSIS_ID, {
    status: 'in_progress',
    theme: 'Tema',
    observation: 'Obs',
    paidTransport: true,
  });
  const detail = await proveedorApi.getInvitation(INVITATION_ID);

  assert.equal(listed.length, 1);
  assert.equal(updated.status, 'in_progress');
  assert.equal(detail.id, INVITATION_ID);

  const listCall = fetchMock.calls[0];
  const url = new URL(listCall.url, 'http://localhost');
  assert.equal(url.pathname, '/api/analysis');
  assert.equal(url.searchParams.get('limit'), '200');
  assert.equal(url.searchParams.get('status'), 'pending');
  assert.equal(url.searchParams.get('paidTransport'), 'true');
  assert.equal(listCall.headers.Authorization, 'Bearer provider-token');
  assert.equal(listCall.headers['x-company-id'], 'company-1');

  const updateCall = fetchMock.calls[1];
  assert.equal(updateCall.method, 'PATCH');
  assert.equal(updateCall.url, `/api/analysis/${ANALYSIS_ID}`);
  assert.equal(updateCall.headers['x-company-id'], 'company-1');
  assert.deepEqual(JSON.parse(updateCall.init.body), {
    status: 'in_progress',
    theme: 'Tema',
    observation: 'Obs',
    paidTransport: true,
  });
});

test('cerrar análisis con formulario pendiente responde 409', async () => {
  config.setSessionToken('provider-token');
  config.setActiveCompanyId('company-1');
  fetchMock = mockFetch(() =>
    jsonResponse(
      {
        statusCode: 409,
        error: 'Conflict',
        message: 'No se puede cerrar el análisis si el formulario no está finalizado.',
      },
      409,
    ),
  );

  await assert.rejects(
    () => proveedorApi.updateAnalysis(ANALYSIS_ID, { status: 'finish' }),
    (error) =>
      error instanceof config.ApiError &&
      error.status === 409 &&
      detailMethods.analysisErrorMessage(error) ===
        'No se puede cerrar el análisis si el formulario no está finalizado.',
  );
});
