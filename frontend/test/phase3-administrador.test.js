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
let legalMethods;
let navMethods;
let paramMethods;
let adminstradorApi;
let config;
let env;
let fetchMock;

before(async () => {
  env = installBrowserGlobals();
  app = await startModuleServer();
  config = await app.load('shared/core/api/config.ts');
  adminstradorApi = await app.load('shared/core/api/administrador/index.ts');
  legalMethods = await app.load('pages/private/legal-info-page/methods.ts');
  navMethods = await app.load('pages/private/navigation-page/methods.ts');
  paramMethods = await app.load('pages/private/company-params-page/methods.ts');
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

const LEGAL = {
  id: 'l-1',
  name: 'Documentos legales',
  title: 'Información legal',
  content: 'Contenido legal',
  links: [{ label: 'Cámara', url: 'https://example.com' }],
  file: 'f-existing',
  active: true,
  lastUpdate: '2026-12-28T10:00:00Z',
  dateCreated: '2026-12-28T10:00:00Z',
};

test('información legal valida obligatorios y limpia enlaces', () => {
  assert.equal(legalMethods.buildLegalInfoPayload({}).ok, false);
  assert.equal(legalMethods.buildLegalInfoPayload({ name: 'A', title: 'B' }).ok, false);

  const invalidLink = legalMethods.buildLegalInfoPayload({
    name: 'A',
    title: 'B',
    content: 'C',
    links: [{ label: 'Solo etiqueta', url: '' }],
  });
  assert.equal(invalidLink.ok, false);

  const result = legalMethods.buildLegalInfoPayload(
    {
      name: ' Documentos ',
      title: ' Título ',
      content: ' Contenido ',
      links: [
        { label: ' Cámara ', url: ' https://example.com ' },
        { label: '', url: '' },
      ],
      file: null,
    },
    'f-existing',
  );
  assert.equal(result.ok, true);
  assert.equal(result.file, null);
  assert.deepEqual(result.payload, {
    name: 'Documentos',
    title: 'Título',
    content: 'Contenido',
    links: [{ label: 'Cámara', url: 'https://example.com' }],
    file: 'f-existing',
  });

  const uploaded = new File(['hola'], 'legal.pdf', { type: 'application/pdf' });
  const withFile = legalMethods.buildLegalInfoPayload(
    {
      name: 'A',
      title: 'B',
      content: 'C',
      links: [],
      file: uploaded,
    },
    null,
  );
  assert.equal(withFile.file, uploaded);
  assert.equal('file' in withFile.payload, false);
});

test('legalInfoToFormValues conserva enlaces y limpia el archivo', () => {
  const values = legalMethods.legalInfoToFormValues(LEGAL);
  assert.deepEqual(values, {
    name: 'Documentos legales',
    title: 'Información legal',
    content: 'Contenido legal',
    links: [{ label: 'Cámara', url: 'https://example.com' }],
    file: null,
  });
  assert.equal(legalMethods.linksSummary(LEGAL.links), 'Cámara');
  assert.equal(legalMethods.linksSummary([]), '—');
});

test('árbol de menú y matriz de permisos por rol', () => {
  const items = [
    { id: 'm-2', name: 'Usuarios', route: '/users', isChild: false, active: true },
    { id: 'm-1', name: 'Empresas', route: '/companies', isChild: false, active: true },
    {
      id: 'm-3',
      name: 'Hijo',
      route: '/hijo',
      isChild: true,
      uuidFather: 'm-1',
      active: true,
    },
    { id: 'm-4', name: 'Huérfano', route: '/huerfano', isChild: true, uuidFather: 'nope', active: true },
  ];
  const tree = navMethods.buildMenuTree(items);
  assert.deepEqual(
    tree.map((node) => node.name),
    ['Empresas', 'Huérfano', 'Usuarios'],
  );
  assert.equal(tree[0].children[0].name, 'Hijo');

  const matrix = navMethods.buildPermissionMatrix(items, [
    { id: 'p-1', menuId: 'm-1', role: 'Administrador', active: true },
    { id: 'p-2', menuId: 'm-1', role: 'cliente', active: false },
    { id: 'p-3', menuId: 'm-3', role: 'Administrador', active: true },
  ]);
  const empresas = matrix.find((row) => row.menu.id === 'm-1');
  assert.equal(empresas.permissions.Administrador, true);
  assert.equal(empresas.permissions.cliente, false);
  assert.equal(empresas.permissions.admin, false);
  const child = matrix.find((row) => row.menu.id === 'm-3');
  assert.equal(child.depth, 1);
  assert.equal(child.permissions.Administrador, true);
});

test('parámetros de empresa validan y convierten vacíos en null', () => {
  assert.equal(paramMethods.buildCompanyParamPayload({}).ok, false);
  assert.equal(paramMethods.buildCompanyParamPayload({ type: 'x' }).ok, false);

  const result = paramMethods.buildCompanyParamPayload({
    type: ' department ',
    name: ' Antioquia ',
    label: '',
    value: '05',
    code: '  ',
    parentCode: '',
    active: true,
  });
  assert.equal(result.ok, true);
  assert.deepEqual(result.payload, {
    type: 'department',
    name: 'Antioquia',
    label: null,
    value: '05',
    code: null,
    parentCode: null,
    active: true,
  });

  assert.deepEqual(
    paramMethods.companyParamToFormValues({
      id: 'p-1',
      type: 't',
      name: 'n',
      label: null,
      value: 'v',
      code: null,
      parentCode: 'pc',
      globalParamId: null,
      active: false,
      lastUpdate: '',
      dateCreated: '',
    }),
    {
      type: 't',
      name: 'n',
      label: '',
      value: 'v',
      code: '',
      parentCode: 'pc',
      active: false,
    },
  );
  assert.equal(paramMethods.mapEffectiveRow({ source: 'company' }).sourceLabel, 'Empresa');
  assert.equal(paramMethods.mapEffectiveRow({ source: 'global' }).sourceLabel, 'Global');
});

test('API del Administrador usa la empresa activa en rutas de empresa', async () => {
  config.setSessionToken('admin-token');
  config.setActiveCompanyId('company-1');
  fetchMock = mockFetch((call) => {
    if (call.method === 'DELETE') return noContentResponse();
    if (call.method === 'GET' && call.url.startsWith('/api/menu')) return jsonResponse([]);
    if (call.method === 'GET' && call.url.startsWith('/api/company-params')) return jsonResponse([]);
    if (call.method === 'GET' && call.url.startsWith('/api/params')) return jsonResponse([]);
    if (call.method === 'GET' && call.url.startsWith('/api/forms')) return jsonResponse([]);
    if (call.method === 'GET' && call.url.startsWith('/api/legal-info')) return jsonResponse([LEGAL]);
    return jsonResponse(LEGAL, call.method === 'POST' ? 201 : 200);
  });

  await adminstradorApi.listLegalInfo();
  await adminstradorApi.createLegalInfo({
    name: 'Documentos',
    title: 'Título',
    content: 'Contenido',
  });
  await adminstradorApi.updateLegalInfo('l-1', { title: 'Nuevo' });
  await adminstradorApi.deleteLegalInfo('l-1');
  const file = new File(['%PDF'], 'a.pdf', { type: 'application/pdf' });
  await adminstradorApi.uploadFile(file);
  await adminstradorApi.listMenu();
  await adminstradorApi.listMenuPermissions();
  await adminstradorApi.listForms();
  await adminstradorApi.getForm('form-1');
  await adminstradorApi.listCompanyParams();
  await adminstradorApi.getParams();
  await adminstradorApi.createCompanyParam({ type: 'x', name: 'y' });
  await adminstradorApi.updateCompanyParam('p-1', { active: false });
  await adminstradorApi.deleteCompanyParam('p-1');

  assert.equal(fetchMock.calls[0].url, '/api/legal-info');
  assert.equal(fetchMock.calls[0].headers['x-company-id'], 'company-1');
  assert.equal(fetchMock.calls[1].method, 'POST');
  assert.equal(fetchMock.calls[2].method, 'PATCH');
  assert.equal(fetchMock.calls[3].method, 'DELETE');
  assert.equal(fetchMock.calls[4].url, '/api/files');
  assert.equal(fetchMock.calls[4].headers['x-company-id'], 'company-1');
  const menuCall = fetchMock.calls.find((call) => call.url === '/api/menu');
  assert.equal(menuCall.headers['x-company-id'], undefined);
  const formsCall = fetchMock.calls.find((call) => call.url === '/api/forms');
  assert.equal(formsCall.headers['x-company-id'], 'company-1');
  const formTreeCall = fetchMock.calls.find((call) => call.url === '/api/forms/form-1');
  assert.equal(formTreeCall.headers['x-company-id'], 'company-1');
  const paramsCall = fetchMock.calls.find((call) => call.url === '/api/params');
  assert.equal(paramsCall.headers['x-company-id'], 'company-1');
});
