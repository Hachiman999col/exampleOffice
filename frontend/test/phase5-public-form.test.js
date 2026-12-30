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

function makeInput(overrides) {
  return {
    id: `input-${overrides.name}`,
    name: 'campo',
    label: 'Campo',
    description: null,
    type: 'text',
    optionParam: null,
    active: true,
    requiered: false,
    hiddenValidationName: null,
    nameValidations: [],
    sectionId: 'section-1',
    order: 1,
    lastUpdate: '',
    dateCreated: '',
    ...overrides,
  };
}

const SECTION_1 = {
  id: 'section-1',
  name: 'Datos generales',
  logName: 'datos_generales',
  codeSection: 'S1',
  description: 'Información básica',
  formId: FORM_ID,
  order: 1,
  lastUpdate: '',
  active: true,
  dateCreated: '',
  inputs: [
    makeInput({
      name: 'departamento',
      label: 'Departamento',
      type: 'select',
      optionParam: 'department',
      requiered: true,
    }),
    makeInput({
      name: 'municipio',
      label: 'Municipio',
      type: 'select',
      optionParam: 'municipality',
      requiered: true,
    }),
    makeInput({ name: 'direccion', label: 'Dirección', type: 'text', nameValidations: [{ type: 'maxLength', value: 80 }] }),
    makeInput({ name: 'fecha', label: 'Fecha', type: 'date' }),
    makeInput({ name: 'correo', label: 'Correo', type: 'email' }),
    makeInput({ name: 'telefono', label: 'Teléfono', type: 'number', nameValidations: [{ type: 'min', value: 1 }, { type: 'max', value: 999 }] }),
    makeInput({ name: 'acepta', label: 'Acepta', type: 'checkbox' }),
    makeInput({ name: 'adjunto', label: 'Adjunto', type: 'file' }),
    makeInput({ name: 'oculto', label: 'Oculto', active: false }),
  ],
};

const SECTION_2 = {
  ...SECTION_1,
  id: 'section-2',
  name: 'Cuenta de cobro',
  logName: 'cuenta_cobro',
  codeSection: 'S2',
  order: 2,
  inputs: [
    makeInput({ name: 'banco', label: 'Banco', type: 'text' }),
    makeInput({ name: 'numeroCuenta', label: 'Número de cuenta', type: 'text' }),
  ],
};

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
  sections: [SECTION_1, SECTION_2],
};

const SESSION = {
  user: {
    id: '33333333-3333-4333-8333-333333333333',
    name: 'Carla',
    lastName: 'Cliente',
    email: 'carla@test.local',
    typeDocument: 'CC',
    document: '1',
    active: true,
  },
  invitation: { id: INVITATION_ID, userId: 'u-client', typeForm: FORM_ID, active: true, url: `/form/${INVITATION_ID}` },
  form: FORM,
  answers: {
    invitationId: INVITATION_ID,
    values: { departamento: '05', direccion: 'Calle 1' },
    formStatus: 'draft',
    finishedAt: null,
    lastUpdate: null,
    dateCreated: null,
  },
  token: 'fill-token-123',
};

let app;
let completeMethods;
let otpMethods;
let answersMethods;
let general;
let config;
let env;
let fetchMock;

before(async () => {
  env = installBrowserGlobals();
  app = await startModuleServer();
  completeMethods = await app.load('pages/public/form-complete-page/methods.ts');
  otpMethods = await app.load('pages/public/form-otp-page/methods.ts');
  answersMethods = await app.load('components/ui/answers/methods.ts');
  general = await app.load('shared/core/api/general/index.ts');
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

test('convierte secciones activas en campos de form-template', () => {
  const sections = completeMethods.activeSections(FORM);
  assert.equal(sections.length, 2);
  assert.equal(completeMethods.activeInputs(SECTION_1).length, 8);

  const fields = completeMethods.buildFormFieldDefs(SECTION_1, {});
  assert.equal(fields.length, 8);
  const byName = Object.fromEntries(fields.map((field) => [field.name, field]));

  assert.equal(byName.departamento.type, 'select');
  assert.equal(byName.departamento.options.length, 33);
  assert.deepEqual(byName.departamento.options[0], { value: '05', label: 'ANTIOQUIA' });

  assert.equal(byName.municipio.type, 'select');
  assert.equal(byName.municipio.options.length, 0);

  assert.equal(byName.direccion.type, 'text');
  assert.equal(byName.direccion.maxLength, 80);
  assert.equal(byName.fecha.type, 'date');
  assert.equal(byName.telefono.type, 'number');
  assert.equal(byName.telefono.min, 1);
  assert.equal(byName.telefono.max, 999);
  assert.equal(byName.acepta.type, 'checkbox');
  assert.equal(byName.adjunto.type, 'file');
  assert.equal(byName.oculto, undefined);
});

test('filtra municipios según el departamento seleccionado', () => {
  const fields = completeMethods.buildFormFieldDefs(SECTION_1, { departamento: '05' });
  const municipio = fields.find((field) => field.name === 'municipio');
  assert.equal(municipio.options.length, 125);
  assert.equal(municipio.options.some((option) => option.value === '05001'), true);
  assert.equal(municipio.options.every((option) => option.value.startsWith('05')), true);
});

test('valores iniciales conservan respuestas y aplican defaults por tipo', () => {
  assert.deepEqual(
    completeMethods.defaultValuesForSection(SECTION_1, {
      departamento: '05',
      direccion: 'Calle 1',
      adjunto: 'file-uuid',
      acepta: true,
    }),
    {
      departamento: '05',
      municipio: '',
      direccion: 'Calle 1',
      fecha: '',
      correo: '',
      telefono: null,
      acepta: true,
      adjunto: 'file-uuid',
    },
  );
  assert.deepEqual(completeMethods.sectionValues(SECTION_2, { banco: 'X', numeroCuenta: '1', extra: 'no' }), {
    banco: 'X',
    numeroCuenta: '1',
  });
});

test('sube archivos File y conserva UUID existentes al resolver una sección', async () => {
  const uploaded = [];
  const fakeUpload = async (file) => {
    uploaded.push(file.name);
    return `uuid-${uploaded.length}`;
  };

  const section = {
    ...SECTION_1,
    inputs: [
      makeInput({ name: 'adjunto', type: 'file' }),
      makeInput({ name: 'otros', type: 'file' }),
      makeInput({ name: 'existente', type: 'file' }),
      makeInput({ name: 'vacio', type: 'file' }),
    ],
  };
  const fileA = new File(['a'], 'a.pdf', { type: 'application/pdf' });
  const fileB = new File(['b'], 'b.pdf', { type: 'application/pdf' });
  const fileC = new File(['c'], 'c.pdf', { type: 'application/pdf' });

  const resolved = await completeMethods.resolveSectionFiles(
    section,
    {
      adjunto: fileA,
      otros: [fileB, 'ya-subido'],
      existente: 'uuid-previo',
      vacio: null,
    },
    fakeUpload,
  );

  assert.deepEqual(uploaded, ['a.pdf', 'b.pdf']);
  assert.equal(resolved.adjunto, 'uuid-1');
  assert.deepEqual(resolved.otros, ['uuid-2', 'ya-subido']);
  assert.equal(resolved.existente, 'uuid-previo');
  assert.equal(resolved.vacio, null);
});

test('mapea errores 422 por sección y detecta la primera sección con error', () => {
  const errors = [
    { input: 'banco', message: 'Banco obligatorio' },
    { input: 'municipio', message: 'Municipio obligatorio' },
    { input: 'desconocido', message: 'Otro' },
  ];
  assert.deepEqual(completeMethods.mapSectionErrors(errors, SECTION_1), {
    municipio: 'Municipio obligatorio',
  });
  assert.deepEqual(completeMethods.mapSectionErrors(errors, SECTION_2), {
    banco: 'Banco obligatorio',
  });
  assert.equal(completeMethods.sectionIndexForErrors([SECTION_1, SECTION_2], errors), 0);
  assert.equal(
    completeMethods.sectionIndexForErrors([SECTION_1, SECTION_2], [{ input: 'banco', message: 'x' }]),
    1,
  );
  assert.equal(completeMethods.sectionIndexForErrors([SECTION_1, SECTION_2], []), -1);
});

test('arma el payload final con solo campos activos y detecta finalizado', () => {
  const payload = completeMethods.buildFinishPayload([SECTION_1, SECTION_2], [
    { departamento: '05', oculto: 'ignorar', extra: 'fuera' },
    { banco: 'Banco X' },
  ]);
  assert.equal(payload.formStatus, 'finish');
  assert.equal(payload.values.departamento, '05');
  assert.equal(payload.values.banco, 'Banco X');
  assert.equal('oculto' in payload.values, false);
  assert.equal('extra' in payload.values, false);
  assert.equal(completeMethods.isAnswersFinished(SESSION.answers), false);
  assert.equal(completeMethods.isAnswersFinished({ ...SESSION.answers, formStatus: 'finish' }), true);
  assert.equal(completeMethods.isAnswersFinished(null), false);
});

test('formatea respuestas legibles por sección', () => {
  const sections = answersMethods.buildAnswerSections(FORM, {
    invitationId: INVITATION_ID,
    formStatus: 'finish',
    values: {
      departamento: '05',
      municipio: '05001',
      acepta: true,
      adjunto: 'file-uuid',
      telefono: 3001234567,
      correo: '',
    },
    finishedAt: null,
    lastUpdate: null,
    dateCreated: null,
  });
  assert.equal(sections.length, 2);
  const byName = Object.fromEntries(sections[0].rows.map((row) => [row.input.name, row.display]));
  assert.equal(byName.departamento, 'ANTIOQUIA');
  assert.equal(byName.municipio, 'MEDELLÍN');
  assert.equal(byName.acepta, 'Sí');
  assert.equal(byName.adjunto, 'Archivo adjunto');
  assert.equal(byName.telefono, '3001234567');
  assert.equal(byName.correo, '—');
  assert.equal(byName.oculto, undefined);
  assert.equal(answersMethods.formatAnswerValue(makeInput({ type: 'checkbox' }), false), 'No');
  assert.equal(answersMethods.formatAnswerValue(makeInput({ type: 'file' }), ['a', 'b']), '2 archivo(s) adjunto(s)');
  assert.equal(answersMethods.formatAnswerValue(makeInput({ type: 'text' }), ['a', 'b']), 'a, b');
});

test('OTP valida formato de 6 dígitos y traduce errores del backend', () => {
  assert.deepEqual(otpMethods.validateFormOtpCode('123456'), { ok: true });
  assert.equal(otpMethods.validateFormOtpCode('12345').ok, false);
  assert.equal(otpMethods.validateFormOtpCode('abcdef').ok, false);
  assert.equal(otpMethods.formOtpError(new config.ApiError('x', 404)), 'El enlace no es válido o la invitación no existe.');
  assert.equal(otpMethods.formOtpError(new config.ApiError('x', 429)), 'Demasiados intentos. Solicita un código nuevo más tarde.');
  assert.equal(otpMethods.formOtpError(new config.ApiError('Código incorrecto', 401)), 'Código incorrecto');
  assert.equal(otpMethods.formOtpError(new config.ApiError('Sin permiso', 403)), 'Sin permiso');
  assert.equal(otpMethods.formOtpError(new Error('Red caída')), 'Red caída');
  assert.equal(otpMethods.formOtpError(null), 'No se pudo validar el código. Inténtalo de nuevo.');
});

test('API pública: OTP, token de llenado y llamadas autenticadas sin empresa', async () => {
  fetchMock = mockFetch((call) => {
    if (call.url.endsWith('/otp')) {
      return jsonResponse({ sent: true, expiresAt: '2026-12-28T12:00:00Z', otp: '123456' });
    }
    if (call.url.endsWith('/verify-otp')) {
      return jsonResponse({ ...SESSION, otp: '123456' });
    }
    if (call.url === '/api/public/form/session') {
      return jsonResponse({ user: SESSION.user, invitation: SESSION.invitation, form: FORM, answers: SESSION.answers });
    }
    if (call.url.endsWith('/answers')) {
      return jsonResponse({ answers: { ...SESSION.answers, formStatus: 'finish', values: { banco: 'X' } }, analysis: null });
    }
    if (call.url === '/api/public/form/files') {
      return jsonResponse({ id: 'file-uuid', name: 'a.pdf', kind: 'uploaded', extension: 'pdf', mimeType: 'application/pdf', size: 1, dateCreated: '', lastUpdate: '' }, 201);
    }
    return jsonResponse({}, 404);
  });

  const otp = await general.requestFormOtp(INVITATION_ID);
  assert.equal(otp.otp, '123456');

  const verified = await general.verifyFormOtp(INVITATION_ID, '123456');
  assert.equal(verified.token, 'fill-token-123');
  assert.equal(config.getFillToken(INVITATION_ID), 'fill-token-123');
  assert.equal(config.getSessionToken(), null);

  await general.getFormSession(INVITATION_ID);
  await general.updateFormAnswers(INVITATION_ID, { values: { banco: 'X' }, formStatus: 'finish' });
  const file = new File(['hola'], 'a.pdf', { type: 'application/pdf' });
  const uploaded = await general.uploadPublicFormFile(INVITATION_ID, file);
  assert.equal(uploaded.id, 'file-uuid');

  const [otpCall, verifyCall, sessionCall, answersCall, filesCall] = fetchMock.calls;
  assert.equal(otpCall.method, 'POST');
  assert.equal(otpCall.url, `/api/public/form/${INVITATION_ID}/otp`);
  assert.equal(otpCall.headers.Authorization, undefined);
  assert.equal(otpCall.headers['x-company-id'], undefined);

  assert.equal(verifyCall.url, `/api/public/form/${INVITATION_ID}/verify-otp`);
  assert.equal(JSON.parse(verifyCall.init.body).otp, '123456');

  assert.equal(sessionCall.url, '/api/public/form/session');
  assert.equal(sessionCall.headers.Authorization, 'Bearer fill-token-123');
  assert.equal(sessionCall.headers['x-company-id'], undefined);

  assert.equal(answersCall.method, 'PATCH');
  assert.equal(answersCall.url, `/api/public/form/${INVITATION_ID}/answers`);
  assert.equal(answersCall.headers.Authorization, 'Bearer fill-token-123');
  assert.deepEqual(JSON.parse(answersCall.init.body), { values: { banco: 'X' }, formStatus: 'finish' });

  assert.equal(filesCall.method, 'POST');
  assert.equal(filesCall.url, '/api/public/form/files');
  assert.equal(filesCall.headers.Authorization, 'Bearer fill-token-123');
  assert.equal(filesCall.headers['Content-Type'], undefined);
  assert.equal(filesCall.init.body instanceof FormData, true);
});

test('OTP incorrecto no guarda token de llenado', async () => {
  fetchMock = mockFetch(() =>
    jsonResponse({ statusCode: 401, error: 'Unauthorized', message: 'Código inválido' }, 401),
  );
  await assert.rejects(
    () => general.verifyFormOtp(INVITATION_ID, '000000'),
    (error) => error instanceof config.ApiError && error.status === 401,
  );
  assert.equal(config.getFillToken(INVITATION_ID), null);
});
