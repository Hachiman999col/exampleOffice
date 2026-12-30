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
let config;
let env;
let fetchMock;

before(async () => {
  env = installBrowserGlobals();
  app = await startModuleServer();
  config = await app.load('shared/core/api/config.ts');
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

test('config exporta get, post, put, patch y delete', () => {
  for (const method of ['get', 'post', 'put', 'patch', 'delete', 'remove', 'del', 'request']) {
    assert.equal(typeof config[method], 'function', `${method} debe ser una función`);
  }
  assert.equal(config.del, config.remove);
  assert.equal(config.delete, config.remove);
});

test('get envía token de sesión y empresa activa', async () => {
  config.setSessionToken('token-1');
  config.setActiveCompanyId('company-1');
  fetchMock = mockFetch(() => jsonResponse([{ id: 1 }]));

  const result = await config.get('/users');

  assert.deepEqual(result, [{ id: 1 }]);
  assert.equal(fetchMock.calls.length, 1);
  const [call] = fetchMock.calls;
  assert.equal(call.url, '/api/users');
  assert.equal(call.method, 'GET');
  assert.equal(call.headers.Authorization, 'Bearer token-1');
  assert.equal(call.headers['x-company-id'], 'company-1');
});

test('query string omite vacíos y convierte booleanos', async () => {
  config.setSessionToken('token-1');
  fetchMock = mockFetch(() => jsonResponse([]));

  await config.get('/companies', { query: { active: true, limit: 500, name: '', offset: undefined } });

  assert.equal(fetchMock.calls[0].url, '/api/companies?active=true&limit=500');
});

test('post, put, patch y delete usan su método y envían JSON', async () => {
  config.setSessionToken('token-1');
  fetchMock = mockFetch((call) =>
    call.method === 'DELETE' ? noContentResponse() : jsonResponse({ ok: true }),
  );

  await config.post('/users', { email: 'a@b.co' });
  await config.put('/users/1', { name: 'Ana' });
  await config.patch('/users/1', { active: false });
  const deleted = await config.delete('/users/1');

  assert.equal(deleted, undefined);
  assert.deepEqual(
    fetchMock.calls.map((call) => call.method),
    ['POST', 'PUT', 'PATCH', 'DELETE'],
  );
  assert.equal(fetchMock.calls[0].headers['Content-Type'], 'application/json');
  assert.equal(fetchMock.calls[0].init.body, JSON.stringify({ email: 'a@b.co' }));
});

test('FormData se envía sin Content-Type manual', async () => {
  config.setSessionToken('token-1');
  fetchMock = mockFetch(() => jsonResponse({ id: 'file-1' }));

  const form = new FormData();
  form.append('file', new Blob(['hola'], { type: 'text/plain' }), 'soporte.txt');
  await config.post('/files', form);

  const [call] = fetchMock.calls;
  assert.equal(call.init.body, form);
  assert.equal(call.headers['Content-Type'], undefined);
});

test('valida sesión ausente y empresa requerida', async () => {
  await assert.rejects(
    () => config.get('/companies'),
    (error) => error.name === 'ApiError' && error.status === 401,
  );

  config.setSessionToken('token-1');
  await assert.rejects(
    () => config.get('/forms', { company: 'required' }),
    (error) =>
      error.name === 'ApiError' &&
      error.status === 400 &&
      error.message === 'Falta el encabezado x-company-id.',
  );
});

test('auth none no envía token y fill usa el token de llenado', async () => {
  config.setSessionToken('session-token');
  config.setActiveCompanyId('company-1');
  config.setFillToken('inv-1', 'fill-token');
  fetchMock = mockFetch(() => jsonResponse({ ok: true }));

  await config.post('/auth/login', { email: 'a@b.co', password: 'x' }, { auth: 'none' });
  await config.get('/public/form/session', { auth: 'fill', invitationId: 'inv-1' });

  assert.equal(fetchMock.calls[0].headers.Authorization, undefined);
  assert.equal(fetchMock.calls[0].headers['x-company-id'], undefined);
  assert.equal(fetchMock.calls[1].headers.Authorization, 'Bearer fill-token');
  assert.equal(fetchMock.calls[1].headers['x-company-id'], undefined);

  await assert.rejects(
    () => config.get('/public/form/session', { auth: 'fill', invitationId: 'inv-2' }),
    (error) => error.name === 'ApiError' && error.status === 401,
  );
});

test('normaliza errores del backend a ApiError con errores por campo', async () => {
  config.setSessionToken('token-1');
  fetchMock = mockFetch(() =>
    jsonResponse(
      {
        statusCode: 422,
        error: 'Unprocessable Entity',
        message: 'El formulario tiene errores de validación.',
        errors: [{ input: 'nit', inputId: 'i-1', message: 'El campo es obligatorio.' }],
      },
      422,
    ),
  );

  await assert.rejects(
    () => config.patch('/public/form/x/answers', { formStatus: 'finish' }, { auth: 'none' }),
    (error) => {
      assert.equal(error.name, 'ApiError');
      assert.equal(error.status, 422);
      assert.equal(error.message, 'El formulario tiene errores de validación.');
      assert.deepEqual(error.errors, [
        { input: 'nit', inputId: 'i-1', message: 'El campo es obligatorio.' },
      ]);
      return true;
    },
  );
});

test('download usa responseType blob y 204 devuelve undefined', async () => {
  config.setSessionToken('token-1');
  fetchMock = mockFetch((call) => {
    if (call.url.endsWith('/download')) {
      return new Response('PDF', { status: 200, headers: { 'content-type': 'application/pdf' } });
    }
    return noContentResponse();
  });

  const blob = await config.get('/files/f1/download', {
    company: 'required',
    companyId: 'c1',
    responseType: 'blob',
  });
  assert.equal(await blob.text(), 'PDF');

  const none = await config.remove('/files/f1', { companyId: 'c1' });
  assert.equal(none, undefined);
});
