import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  installBrowserGlobals,
  jsonResponse,
  mockFetch,
  startModuleServer,
} from './helpers.js';

let app;
let methods;
let adminApi;
let config;
let env;
let fetchMock;

before(async () => {
  env = installBrowserGlobals();
  app = await startModuleServer();
  config = await app.load('shared/core/api/config.ts');
  adminApi = await app.load('shared/core/api/admin/index.ts');
  methods = await app.load('pages/private/companies-page/methods.ts');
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

const COMPANY = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Empresa Uno',
  slug: 'empresa_uno',
  dbName: 'empresa_empresa_uno',
  legalName: 'Empresa Uno S.A.S.',
  nit: '900123456-7',
  logoFileId: null,
  mainResponsible: null,
  active: true,
  dateCreated: '2026-12-28T10:00:00Z',
  lastUpdate: '2026-12-28T10:00:00Z',
};

test('crear empresa exige nombre y recorta campos', () => {
  assert.deepEqual(methods.buildCreateCompanyPayload({}), {
    ok: false,
    error: 'El nombre de la empresa es obligatorio.',
  });
  assert.deepEqual(methods.buildCreateCompanyPayload({ name: '   ' }), {
    ok: false,
    error: 'El nombre de la empresa es obligatorio.',
  });

  assert.deepEqual(
    methods.buildCreateCompanyPayload({
      name: '  Nueva Empresa  ',
      slug: '  ',
      legalName: ' Nueva S.A.S. ',
      nit: ' 900 ',
    }),
    {
      ok: true,
      payload: {
        name: 'Nueva Empresa',
        legalName: 'Nueva S.A.S.',
        nit: '900',
      },
    },
  );
});

test('crear empresa incluye slug cuando se escribe', () => {
  assert.deepEqual(
    methods.buildCreateCompanyPayload({ name: 'Empresa', slug: 'mi_slug' }),
    { ok: true, payload: { name: 'Empresa', slug: 'mi_slug' } },
  );
});

test('editar empresa convierte vacíos en null y envía active', () => {
  assert.deepEqual(
    methods.buildUpdateCompanyPayload({
      name: ' Empresa Dos ',
      legalName: '',
      nit: '',
      active: false,
    }),
    {
      ok: true,
      payload: { name: 'Empresa Dos', legalName: null, nit: null, active: false },
    },
  );
  assert.equal(methods.buildUpdateCompanyPayload({ name: '' }).ok, false);
});

test('companyToFormValues rellena el formulario de edición', () => {
  assert.deepEqual(methods.companyToFormValues(COMPANY), {
    name: 'Empresa Uno',
    legalName: 'Empresa Uno S.A.S.',
    nit: '900123456-7',
    active: true,
  });
});

test('describeApiError muestra mensaje y errores por campo', () => {
  const apiError = new config.ApiError('Error de validación.', 400, {
    errors: [{ input: 'name', message: 'El nombre es obligatorio.' }],
  });
  assert.equal(
    methods.describeApiError(apiError, 'fallback'),
    'Error de validación. El nombre es obligatorio.',
  );
  assert.equal(methods.describeApiError(new Error('Sin red'), 'fallback'), 'Sin red');
  assert.equal(methods.describeApiError(null, 'fallback'), 'fallback');
});

test('API admin de empresas usa GET, POST y PATCH con token', async () => {
  config.setSessionToken('admin-token');
  config.setActiveCompanyId('empresa-activa');
  fetchMock = mockFetch((call) => {
    if (call.method === 'GET') return jsonResponse([COMPANY]);
    return jsonResponse(COMPANY, call.method === 'POST' ? 201 : 200);
  });

  const list = await adminApi.listCompanies({ active: true, limit: 500 });
  await adminApi.createCompany({ name: 'Empresa Uno' });
  await adminApi.updateCompany(COMPANY.id, { active: false });

  assert.equal(list.length, 1);
  assert.equal(fetchMock.calls[0].url, '/api/companies?active=true&limit=500');
  assert.equal(fetchMock.calls[0].headers.Authorization, 'Bearer admin-token');
  assert.equal(fetchMock.calls[0].headers['x-company-id'], undefined);
  assert.equal(fetchMock.calls[1].method, 'POST');
  assert.equal(fetchMock.calls[1].url, '/api/companies');
  assert.equal(fetchMock.calls[2].method, 'PATCH');
  assert.equal(fetchMock.calls[2].url, `/api/companies/${COMPANY.id}`);
  assert.deepEqual(JSON.parse(fetchMock.calls[2].init.body), { active: false });
});
