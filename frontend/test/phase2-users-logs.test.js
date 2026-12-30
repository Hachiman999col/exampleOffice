import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  installBrowserGlobals,
  jsonResponse,
  mockFetch,
  noContentResponse,
  startModuleServer,
} from './helpers.js';

let app;
let userMethods;
let logMethods;
let adminApi;
let config;
let env;
let fetchMock;

before(async () => {
  env = installBrowserGlobals();
  app = await startModuleServer();
  config = await app.load('shared/core/api/config.ts');
  adminApi = await app.load('shared/core/api/admin/index.ts');
  userMethods = await app.load('pages/private/users-page/methods.ts');
  logMethods = await app.load('pages/private/logs-page/methods.ts');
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

const USER = {
  id: 'u-1',
  name: 'Luis',
  lastName: 'Proveedor',
  Rol: 'proveedor',
  email: 'luis@test.local',
  typeDocument: 'CC',
  document: '123',
  active: true,
  companies: [{ id: 'c-1', name: 'Empresa Uno', slug: 'uno', active: true }],
};

test('crear usuario valida campos obligatorios y contraseña', () => {
  assert.equal(userMethods.buildCreateUserPayload({}).ok, false);
  assert.equal(
    userMethods.buildCreateUserPayload({
      name: 'Ana',
      lastName: 'Pérez',
      email: 'correo-malo',
      typeDocument: 'CC',
      document: '1',
      Rol: 'cliente',
      company: 'c-1',
      password: 'Password123',
    }).ok,
    false,
  );

  const shortPassword = userMethods.buildCreateUserPayload({
    name: 'Ana',
    lastName: 'Pérez',
    email: 'ana@test.local',
    typeDocument: 'CC',
    document: '1',
    Rol: 'cliente',
    company: 'c-1',
    password: '123',
  });
  assert.equal(shortPassword.ok, false);
  assert.match(shortPassword.error, /8 caracteres/);

  const result = userMethods.buildCreateUserPayload({
    name: ' Ana ',
    lastName: ' Pérez ',
    email: 'ana@test.local',
    typeDocument: 'CC',
    document: ' 123 ',
    Rol: 'Administrador',
    company: 'c-1',
    password: 'Password123',
  });
  assert.equal(result.ok, true);
  assert.deepEqual(result.payload, {
    name: 'Ana',
    lastName: 'Pérez',
    email: 'ana@test.local',
    typeDocument: 'CC',
    document: '123',
    password: 'Password123',
    Rol: 'Administrador',
    companies: ['c-1'],
  });
});

test('editar usuario omite empresas si no cambia y contraseña vacía', () => {
  const base = {
    ...userMethods.userToEditFormValues(USER),
  };
  const same = userMethods.buildUpdateUserPayload(
    { ...base, name: 'Luis Editado', active: false },
    USER,
  );
  assert.equal(same.ok, true);
  assert.deepEqual(same.payload, {
    name: 'Luis Editado',
    lastName: 'Proveedor',
    email: 'luis@test.local',
    typeDocument: 'CC',
    document: '123',
    Rol: 'proveedor',
    active: false,
  });

  const changedCompany = userMethods.buildUpdateUserPayload(
    { ...base, company: 'c-2', password: 'NuevaClave1' },
    USER,
  );
  assert.equal(changedCompany.ok, true);
  assert.deepEqual(changedCompany.payload.companies, ['c-2']);
  assert.equal(changedCompany.payload.password, 'NuevaClave1');
});

test('mapUserRow arma los nombres de empresas', () => {
  const row = userMethods.mapUserRow(USER);
  assert.equal(row.companyNames, 'Empresa Uno');
  assert.equal(
    userMethods.mapUserRow({ ...USER, companies: [] }).companyNames,
    'Sin empresa',
  );
});

test('campos de formulario incluyen tipos de documento y empresas', () => {
  const fields = userMethods.buildCreateUserFields(
    [{ value: 'CC', label: 'Cédula' }],
    [{ id: 'c-1', name: 'Empresa Uno' }],
  );
  const typeDocument = fields.find((field) => field.name === 'typeDocument');
  const company = fields.find((field) => field.name === 'company');
  const role = fields.find((field) => field.name === 'Rol');
  assert.deepEqual(typeDocument.options, [{ value: 'CC', label: 'Cédula' }]);
  assert.deepEqual(company.options, [{ value: 'c-1', label: 'Empresa Uno' }]);
  assert.deepEqual(
    role.options.map((option) => option.value),
    ['Administrador', 'proveedor', 'cliente'],
  );
  assert.ok(fields.some((field) => field.name === 'password' && field.type === 'password'));
});

test('bitácora resuelve empresa, usuario y detalle', () => {
  const lookups = logMethods.buildLogLookups(
    [{ id: 'c-1', name: 'Empresa Uno' }],
    [USER],
  );
  const row = logMethods.mapLogRow(
    {
      id: 'l-1',
      companyId: 'c-1',
      userId: 'u-1',
      action: 'invitation.created',
      entity: 'invitation',
      entityId: 'i-1',
      detail: { userId: 'u-1', typeForm: 'f-1' },
      dateCreated: '2026-12-28T10:00:00Z',
    },
    lookups.companyNames,
    lookups.userLabels,
  );
  assert.equal(row.companyName, 'Empresa Uno');
  assert.equal(row.userLabel, 'Luis Proveedor');
  assert.equal(row.detailText, '{"userId":"u-1","typeForm":"f-1"}');

  const empty = logMethods.mapLogRow(
    {
      id: 'l-2',
      companyId: null,
      userId: null,
      action: 'a',
      entity: 'b',
      entityId: null,
      detail: {},
      dateCreated: '2026-12-28T10:00:00Z',
    },
    new Map(),
    new Map(),
  );
  assert.equal(empty.companyName, '—');
  assert.equal(empty.userLabel, '—');

  const long = logMethods.formatLogDetail({ text: 'x'.repeat(300) });
  assert.ok(long.length <= 140);
  assert.ok(long.endsWith('…'));
});

test('API admin de usuarios, params con empresa y logs', async () => {
  config.setSessionToken('admin-token');
  fetchMock = mockFetch((call) => {
    if (call.method === 'DELETE') return noContentResponse();
    if (call.method === 'GET' && call.url.startsWith('/api/logs')) return jsonResponse([]);
    if (call.method === 'GET' && call.url.startsWith('/api/params')) return jsonResponse([]);
    if (call.method === 'GET') return jsonResponse([USER]);
    return jsonResponse(USER, call.method === 'POST' ? 201 : 200);
  });

  await adminApi.listUsers({ company: 'c-1', role: 'cliente', limit: 500 });
  await adminApi.createUser({
    name: 'Luis',
    lastName: 'Proveedor',
    Rol: 'proveedor',
    email: 'luis@test.local',
    typeDocument: 'CC',
    document: '123',
    password: 'Password123',
    companies: ['c-1'],
  });
  await adminApi.updateUser('u-1', { active: false });
  await adminApi.deleteUser('u-1');
  await adminApi.getParams({ type: 'documentType' }, { companyId: 'c-1' });
  await adminApi.listLogs({ limit: 500 });

  assert.equal(
    fetchMock.calls[0].url,
    '/api/users?company=c-1&role=cliente&limit=500',
  );
  assert.equal(fetchMock.calls[1].method, 'POST');
  assert.equal(fetchMock.calls[1].url, '/api/users');
  assert.equal(fetchMock.calls[2].method, 'PATCH');
  assert.equal(fetchMock.calls[3].method, 'DELETE');
  assert.equal(fetchMock.calls[4].url, '/api/params?type=documentType');
  assert.equal(fetchMock.calls[4].headers['x-company-id'], 'c-1');
  assert.equal(fetchMock.calls[5].url, '/api/logs?limit=500');
});
