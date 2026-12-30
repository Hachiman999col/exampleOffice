import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  installBrowserGlobals,
  jsonResponse,
  mockFetch,
  startModuleServer,
} from './helpers.js';

const USER_CLIENT = {
  id: 'u-1',
  name: 'Carla',
  lastName: 'Cliente',
  Rol: 'cliente',
  email: 'carla@test.local',
  typeDocument: 'CC',
  document: '123',
  active: true,
  companies: [
    { id: 'c-1', name: 'Empresa Uno', slug: 'uno', active: true },
    { id: 'c-2', name: 'Empresa Dos', slug: 'dos', active: true },
  ],
};

const USER_ADMIN = {
  id: 'u-admin',
  name: 'Ana',
  lastName: 'Sistema',
  Rol: 'admin',
  email: 'admin@test.local',
  typeDocument: 'CC',
  document: '1',
  active: true,
  companies: [],
};

let app;
let authModule;
let config;
let router;
let layoutMethods;
let selectMethods;
let env;
let fetchMock;

before(async () => {
  env = installBrowserGlobals();
  app = await startModuleServer();
  config = await app.load('shared/core/api/config.ts');
  authModule = await app.load('shared/context/auth.ts');
  router = await app.load('shared/context/router.ts');
  layoutMethods = await app.load('pages/private/private-layout/methods.ts');
  selectMethods = await app.load('pages/private/select-company-page/methods.ts');
});

after(async () => {
  await app?.close();
  env?.cleanup();
});

beforeEach(() => {
  fetchMock?.restore();
  fetchMock = null;
  authModule.auth.signOut();
  env.localStorage.clear();
  env.sessionStorage.clear();
  router.navigate('/login', { replace: true });
});

test('homePathForRole devuelve la portada de cada rol', () => {
  assert.equal(authModule.homePathForRole('admin'), '/companies');
  assert.equal(authModule.homePathForRole('Administrador'), '/legal-info');
  assert.equal(authModule.homePathForRole('proveedor'), '/invitations');
  assert.equal(authModule.homePathForRole('cliente'), '/my-invitations');
  assert.equal(authModule.homePathForRole(null), '/login');
});

test('signIn con una sola empresa activa la selecciona automáticamente', () => {
  const user = {
    ...USER_CLIENT,
    companies: [{ id: 'c-1', name: 'Empresa Uno', slug: 'uno', active: true }],
  };
  authModule.auth.signIn('token-1', user);

  const state = authModule.auth.get();
  assert.equal(state.status, 'authenticated');
  assert.equal(state.authenticated, true);
  assert.equal(state.companyId, 'c-1');
  assert.equal(state.company.name, 'Empresa Uno');
  assert.equal(authModule.auth.needsCompanySelection(), false);
  assert.equal(config.getSessionToken(), 'token-1');
  assert.equal(config.getActiveCompanyId(), 'c-1');
  assert.equal(authModule.auth.hasRole('cliente'), true);
  assert.equal(authModule.auth.hasRole('proveedor'), false);
});

test('signIn con varias empresas exige seleccionar al inicio', () => {
  authModule.auth.signIn('token-1', USER_CLIENT);

  assert.equal(authModule.auth.get().authenticated, true);
  assert.equal(authModule.auth.get().companyId, null);
  assert.equal(authModule.auth.needsCompanySelection(), true);
  assert.equal(config.getActiveCompanyId(), null);

  authModule.auth.selectCompany('c-2');

  assert.equal(authModule.auth.get().companyId, 'c-2');
  assert.equal(authModule.auth.get().company.name, 'Empresa Dos');
  assert.equal(authModule.auth.needsCompanySelection(), false);
  assert.equal(config.getActiveCompanyId(), 'c-2');

  assert.throws(() => authModule.auth.selectCompany('c-inexistente'));
});

test('admin del sistema no selecciona empresa', () => {
  authModule.auth.signIn('token-admin', USER_ADMIN);

  const state = authModule.auth.get();
  assert.equal(state.authenticated, true);
  assert.equal(state.companyId, null);
  assert.equal(state.company, null);
  assert.equal(state.companies.length, 0);
  assert.equal(authModule.auth.needsCompanySelection(), false);
  assert.equal(config.getActiveCompanyId(), null);
});

test('signOut limpia token, empresa y estado', () => {
  authModule.auth.signIn('token-1', USER_CLIENT);
  authModule.auth.selectCompany('c-1');
  authModule.auth.signOut();

  const state = authModule.auth.get();
  assert.equal(state.status, 'guest');
  assert.equal(state.authenticated, false);
  assert.equal(state.user, null);
  assert.equal(config.getSessionToken(), null);
  assert.equal(config.getActiveCompanyId(), null);
});

test('restore usa GET /auth/me y respeta la empresa guardada', async () => {
  config.setSessionToken('saved-token');
  config.setActiveCompanyId('c-2');
  fetchMock = mockFetch(() => jsonResponse(USER_CLIENT));

  await authModule.auth.restore();

  assert.equal(fetchMock.calls.length, 1);
  assert.equal(fetchMock.calls[0].url, '/api/auth/me');
  assert.equal(fetchMock.calls[0].headers.Authorization, 'Bearer saved-token');
  assert.equal(authModule.auth.get().companyId, 'c-2');
  assert.equal(authModule.auth.get().user.email, USER_CLIENT.email);
});

test('restore con token inválido limpia la sesión', async () => {
  config.setSessionToken('bad-token');
  fetchMock = mockFetch(() =>
    jsonResponse({ statusCode: 401, error: 'Unauthorized', message: 'Token no válido o ausente.' }, 401),
  );

  await authModule.auth.restore();

  assert.equal(authModule.auth.get().status, 'guest');
  assert.equal(config.getSessionToken(), null);
});

test('router separa pathname y query string', () => {
  router.navigate('/users?company=abc');
  assert.equal(router.currentPath.get(), '/users');
  assert.equal(router.currentSearch.get(), '?company=abc');
  assert.equal(router.getSearchParam('company'), 'abc');

  router.navigate('/companies');
  assert.equal(router.currentPath.get(), '/companies');
  assert.equal(router.currentSearch.get(), '');
  assert.equal(router.getSearchParam('company'), null);

  assert.equal(router.buildUrl('/users', { company: 'abc', role: '' }), '/users?company=abc');
});

test('matchRoutes acepta query string y hereda roles', () => {
  const routes = [
    {
      path: '/',
      access: 'private',
      children: [
        { path: '/invitations', roles: ['proveedor'], tag: 'x' },
        { path: '/invitations/:id', roles: ['proveedor'], tag: 'y' },
      ],
    },
  ];

  const list = router.matchRoutes('/invitations?active=true', routes);
  assert.equal(list.at(-1).pattern, '/invitations');
  assert.deepEqual(list.at(-1).roles, ['proveedor']);

  const detail = router.matchRoutes('/invitations/123', routes);
  assert.equal(detail.at(-1).pattern, '/invitations/:id');
  assert.equal(detail.at(-1).params.id, '123');
  assert.equal(router.matchRoutes('/nope', routes), null);
});

test('layout: navegación activa, icono, rol y nombre', () => {
  assert.equal(layoutMethods.isNavActive('/invitations', '/invitations'), true);
  assert.equal(layoutMethods.isNavActive('/invitations/123', '/invitations'), true);
  assert.equal(layoutMethods.isNavActive('/analysis', '/invitations'), false);
  assert.equal(layoutMethods.isNavActive('/', '/'), true);

  assert.match(layoutMethods.navIconForRoute('/users'), /<svg/);
  assert.match(layoutMethods.navIconForRoute('/desconocida'), /<svg/);
  assert.equal(layoutMethods.roleLabel('cliente'), 'Cliente');
  assert.equal(layoutMethods.userFullName(USER_CLIENT), 'Carla Cliente');
  assert.equal(layoutMethods.userFullName(null), 'Usuario');
});

test('selector de empresa solo ofrece empresas activas y no al admin', () => {
  const withInactive = {
    ...USER_CLIENT,
    companies: [
      { id: 'c-1', name: 'Uno', slug: 'uno', active: true },
      { id: 'c-3', name: 'Tres', slug: 'tres', active: false },
    ],
  };
  assert.deepEqual(
    selectMethods.selectableCompanies(withInactive).map((company) => company.id),
    ['c-1'],
  );
  assert.deepEqual(selectMethods.selectableCompanies(USER_ADMIN), []);
});
