import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import {
  api,
  insertUser,
  login,
  seedCompany,
  startTestApp,
  uniqueValue,
} from './helpers.js';

let ctx;
let sysAdmin;
let company;
let companyB;
let admin;
let adminToken;
let providerToken;
let adminB;
let adminBToken;

before(async () => {
  ctx = await startTestApp();
  sysAdmin = await insertUser(ctx, { Rol: 'admin', companies: [] });
  const sysToken = (await login(ctx, sysAdmin.email, sysAdmin.password)).token;

  company = await seedCompany(ctx, {}, sysAdmin.id);
  companyB = await seedCompany(ctx, {}, sysAdmin.id);

  admin = await insertUser(ctx, { Rol: 'Administrador', companies: [company.id] });
  const provider = await insertUser(ctx, { Rol: 'proveedor', companies: [company.id] });
  adminB = await insertUser(ctx, { Rol: 'Administrador', companies: [companyB.id] });

  adminToken = (await login(ctx, admin.email, admin.password)).token;
  providerToken = (await login(ctx, provider.email, provider.password)).token;
  adminBToken = (await login(ctx, adminB.email, adminB.password)).token;
  void sysToken;
});

after(async () => {
  await ctx?.stop();
});

test('Fase 4: al crear la empresa se siembra el formulario de ejemplo con dos secciones', async () => {
  const forms = await api(ctx, 'GET', '/forms', { token: adminToken, companyId: company.id });
  assert.equal(forms.status, 200);
  const example = forms.body.find((form) => form.logName === 'datos_empresa_cuenta_cobro');
  assert.ok(example, 'debe existir el formulario de ejemplo');

  const tree = await api(ctx, 'GET', `/forms/${example.id}`, {
    token: adminToken,
    companyId: company.id,
  });
  assert.equal(tree.status, 200);
  assert.equal(tree.body.sections.length, 2);
  assert.deepEqual(
    tree.body.sections.map((section) => section.name),
    ['Datos básicos de la empresa', 'Cuenta de cobro']
  );

  const [basic, payment] = tree.body.sections;
  assert.equal(basic.order, 1);
  assert.equal(payment.order, 2);
  assert.ok(basic.inputs.length >= 4);
  assert.ok(basic.inputs.some((input) => input.name === 'razonSocial' && input.requiered));
  assert.ok(basic.inputs.some((input) => input.name === 'departamento' && input.optionParam === 'department'));

  const justification = payment.inputs.find((input) => input.name === 'justificacion');
  assert.ok(justification, 'la segunda sección debe tener justificación');
  assert.equal(justification.requiered, true);
  assert.ok(Array.isArray(justification.nameValidations));

  const fileInput = payment.inputs.find((input) => input.type === 'file');
  assert.ok(fileInput, 'la segunda sección debe tener carga de archivo');
  assert.equal(fileInput.requiered, true);

  const inputOrders = payment.inputs.map((input) => input.order);
  assert.deepEqual(inputOrders, [...inputOrders].sort((a, b) => a - b));

  // El proveedor también puede consultar los formularios.
  const providerRead = await api(ctx, 'GET', `/forms/${example.id}`, {
    token: providerToken,
    companyId: company.id,
  });
  assert.equal(providerRead.status, 200);

  // La empresa B tiene su propio formulario sembrado e independiente.
  const formsB = await api(ctx, 'GET', '/forms', { token: adminBToken, companyId: companyB.id });
  assert.equal(formsB.status, 200);
  const exampleB = formsB.body.find((form) => form.logName === 'datos_empresa_cuenta_cobro');
  assert.ok(exampleB);
  assert.notEqual(exampleB.id, example.id);

  const crossCompany = await api(ctx, 'GET', `/forms/${example.id}`, {
    token: adminBToken,
    companyId: companyB.id,
  });
  assert.equal(crossCompany.status, 404);
});

test('Fase 4: la semilla es idempotente al volver a ejecutar el arranque', async () => {
  const { bootstrapDatabase } = await import('../src/db/bootstrap.js');
  await bootstrapDatabase(ctx.app);

  const pool = await ctx.app.db.companyPool(company);
  const { rows } = await pool.query(
    `SELECT count(*)::int AS total FROM form WHERE "logName" = 'datos_empresa_cuenta_cobro'`
  );
  assert.equal(rows[0].total, 1);

  const sections = await pool.query(
    `SELECT count(*)::int AS total FROM "formSections" s
     JOIN form f ON f.id = s."formId" WHERE f."logName" = 'datos_empresa_cuenta_cobro'`
  );
  assert.equal(sections.rows[0].total, 2);
});

test('Fase 4: CRUD relacionado form → secciones → inputs con orden y árbol completo', async () => {
  const formRes = await api(ctx, 'POST', '/form-params', {
    token: adminToken,
    companyId: company.id,
    payload: {
      name: 'Formulario de prueba',
      logName: `form_${uniqueValue('rel')}`,
      userId: admin.id,
    },
  });
  assert.equal(formRes.status, 201);
  const formId = formRes.body.id;

  const sectionLate = await api(ctx, 'POST', '/form-sections', {
    token: adminToken,
    companyId: company.id,
    payload: {
      name: 'Sección dos',
      logName: 'seccion_dos',
      codeSection: 'sec_2',
      formId,
      order: 2,
    },
  });
  assert.equal(sectionLate.status, 201);
  assert.equal(sectionLate.body.formId, formId);
  assert.equal(sectionLate.body.order, 2);

  const sectionFirst = await api(ctx, 'POST', '/form-sections', {
    token: adminToken,
    companyId: company.id,
    payload: {
      name: 'Sección uno',
      logName: 'seccion_uno',
      codeSection: 'sec_1',
      formId,
      order: 1,
    },
  });
  assert.equal(sectionFirst.status, 201);

  const inputLate = await api(ctx, 'POST', '/form-inputs', {
    token: adminToken,
    companyId: company.id,
    payload: {
      name: 'campoB',
      label: 'Campo B',
      type: 'text',
      sectionId: sectionFirst.body.id,
      order: 2,
    },
  });
  assert.equal(inputLate.status, 201);
  assert.equal(inputLate.body.sectionId, sectionFirst.body.id);

  const inputFirst = await api(ctx, 'POST', '/form-inputs', {
    token: adminToken,
    companyId: company.id,
    payload: {
      name: 'campoA',
      label: 'Campo A',
      type: 'number',
      requiered: true,
      sectionId: sectionFirst.body.id,
      order: 1,
      nameValidations: [{ type: 'min', value: 1 }],
    },
  });
  assert.equal(inputFirst.status, 201);

  const inputOther = await api(ctx, 'POST', '/form-inputs', {
    token: adminToken,
    companyId: company.id,
    payload: {
      name: 'campoC',
      label: 'Campo C',
      type: 'file',
      sectionId: sectionLate.body.id,
      order: 1,
    },
  });
  assert.equal(inputOther.status, 201);

  // Validaciones de relación.
  const sectionBadForm = await api(ctx, 'POST', '/form-sections', {
    token: adminToken,
    companyId: company.id,
    payload: {
      name: 'Huérfana',
      logName: 'huerfana',
      codeSection: 'huerfana',
      formId: crypto.randomUUID(),
    },
  });
  assert.equal(sectionBadForm.status, 400);

  const sectionMissingForm = await api(ctx, 'POST', '/form-sections', {
    token: adminToken,
    companyId: company.id,
    payload: { name: 'Sin formulario', logName: 'sinform', codeSection: 'sinform' },
  });
  assert.equal(sectionMissingForm.status, 400);

  const inputBadSection = await api(ctx, 'POST', '/form-inputs', {
    token: adminToken,
    companyId: company.id,
    payload: {
      name: 'huerfano',
      label: 'Huérfano',
      type: 'text',
      sectionId: crypto.randomUUID(),
    },
  });
  assert.equal(inputBadSection.status, 400);

  const inputMissingSection = await api(ctx, 'POST', '/form-inputs', {
    token: adminToken,
    companyId: company.id,
    payload: { name: 'sincampo', label: 'Sin sección', type: 'text' },
  });
  assert.equal(inputMissingSection.status, 400);

  // Solo el Administrador configura formularios.
  const providerCreate = await api(ctx, 'POST', '/form-sections', {
    token: providerToken,
    companyId: company.id,
    payload: {
      name: 'No permitida',
      logName: 'nope',
      codeSection: 'nope',
      formId,
    },
  });
  assert.equal(providerCreate.status, 403);

  // Árbol completo ordenado.
  const tree = await api(ctx, 'GET', `/forms/${formId}`, {
    token: adminToken,
    companyId: company.id,
  });
  assert.equal(tree.status, 200);
  assert.equal(tree.body.id, formId);
  assert.deepEqual(tree.body.sections.map((section) => section.name), ['Sección uno', 'Sección dos']);
  assert.deepEqual(tree.body.sections[0].inputs.map((input) => input.name), ['campoA', 'campoB']);
  assert.deepEqual(tree.body.sections[1].inputs.map((input) => input.name), ['campoC']);

  // Filtros y actualización de orden/relación.
  const filteredSections = await api(ctx, 'GET', `/form-sections?formId=${formId}`, {
    token: adminToken,
    companyId: company.id,
  });
  assert.equal(filteredSections.status, 200);
  assert.equal(filteredSections.body.length, 2);

  const filteredInputs = await api(ctx, 'GET', `/form-inputs?sectionId=${sectionFirst.body.id}`, {
    token: adminToken,
    companyId: company.id,
  });
  assert.equal(filteredInputs.status, 200);
  assert.equal(filteredInputs.body.length, 2);

  const reorder = await api(ctx, 'PATCH', `/form-sections/${sectionLate.body.id}`, {
    token: adminToken,
    companyId: company.id,
    payload: { order: 0 },
  });
  assert.equal(reorder.status, 200);
  assert.equal(reorder.body.order, 0);

  const treeAfter = await api(ctx, 'GET', `/forms/${formId}`, {
    token: adminToken,
    companyId: company.id,
  });
  assert.equal(treeAfter.body.sections[0].name, 'Sección dos');

  const patchInput = await api(ctx, 'PATCH', `/form-inputs/${inputFirst.body.id}`, {
    token: adminToken,
    companyId: company.id,
    payload: { label: 'Campo A actualizado', order: 5 },
  });
  assert.equal(patchInput.status, 200);
  assert.equal(patchInput.body.label, 'Campo A actualizado');
  assert.equal(patchInput.body.order, 5);

  // Borrar el formulario elimina en cascada secciones e inputs.
  const deleteForm = await api(ctx, 'DELETE', `/form-params/${formId}`, {
    token: adminToken,
    companyId: company.id,
  });
  assert.equal(deleteForm.status, 204);

  const pool = await ctx.app.db.companyPool(company);
  const sectionsLeft = await pool.query(
    'SELECT count(*)::int AS total FROM "formSections" WHERE "formId" = $1',
    [formId]
  );
  assert.equal(sectionsLeft.rows[0].total, 0);
  const inputsLeft = await pool.query(
    'SELECT count(*)::int AS total FROM "formInputs" WHERE id = ANY($1::uuid[])',
    [[inputFirst.body.id, inputLate.body.id, inputOther.body.id]]
  );
  assert.equal(inputsLeft.rows[0].total, 0);

  const treeGone = await api(ctx, 'GET', `/forms/${formId}`, {
    token: adminToken,
    companyId: company.id,
  });
  assert.equal(treeGone.status, 404);
});
