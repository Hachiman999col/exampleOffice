import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readdir, access } from 'node:fs/promises';
import path from 'node:path';
import {
  api,
  insertUser,
  login,
  multipartFile,
  seedCompany,
  startTestApp,
  uniqueValue,
} from './helpers.js';

let ctx;
let company;
let adminToken;
let companyAdminToken;
let proveedorToken;
let clienteToken;
let companyAdminUser;

const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAFgwJ/lY5cAAAAAElFTkSuQmCC',
  'base64'
);
const PDF_CONTENT = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n');
const ZIP_MAGIC = Buffer.from([0x50, 0x4b, 0x03, 0x04]);
const OLE_MAGIC = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);

function sampleForExtension(extension) {
  switch (extension) {
    case 'pdf':
      return PDF_CONTENT;
    case 'doc':
      return Buffer.concat([OLE_MAGIC, Buffer.from('documento word')]);
    case 'docx':
      return Buffer.concat([ZIP_MAGIC, Buffer.from('word/document.xml')]);
    case 'xml':
      return Buffer.from('<?xml version="1.0"?><root><item>1</item></root>');
    case 'csv':
      return Buffer.from('nombre,valor\nuno,1\n');
    case 'ods':
      return Buffer.concat([ZIP_MAGIC, Buffer.from('mimetypeapplication/vnd.oasis.opendocument.spreadsheet')]);
    case 'odt':
      return Buffer.concat([ZIP_MAGIC, Buffer.from('mimetypeapplication/vnd.oasis.opendocument.text')]);
    case 'jpeg':
    case 'jpg':
      return Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from('jpeg-data')]);
    case 'png':
      return TINY_PNG;
    case 'tif':
    case 'tiff':
      return Buffer.concat([Buffer.from([0x49, 0x49, 0x2a, 0x00]), Buffer.from('tiff-data')]);
    case 'webp':
      return Buffer.concat([Buffer.from('RIFF'), Buffer.from([0, 0, 0, 0]), Buffer.from('WEBPVP8 ')]);
    default:
      throw new Error(`Extensión de prueba no definida: ${extension}`);
  }
}

async function upload(token, companyId, filename, contentType, content) {
  const body = multipartFile({ filename, contentType, content });
  return api(ctx, 'POST', '/files', {
    token,
    companyId,
    payload: body.payload,
    headers: body.headers,
  });
}

async function uploadedFileCount() {
  try {
    return (await readdir(path.join(ctx.filesDir, 'uploaded'))).length;
  } catch {
    return 0;
  }
}

before(async () => {
  ctx = await startTestApp();
  const sysAdmin = await insertUser(ctx, { Rol: 'admin', companies: [] });
  adminToken = (await login(ctx, sysAdmin.email, sysAdmin.password)).token;

  company = await seedCompany(ctx, {}, sysAdmin.id);

  companyAdminUser = await insertUser(ctx, { Rol: 'Administrador', companies: [company.id] });
  const provider = await insertUser(ctx, { Rol: 'proveedor', companies: [company.id] });
  const client = await insertUser(ctx, { Rol: 'cliente', companies: [company.id] });

  companyAdminToken = (await login(ctx, companyAdminUser.email, companyAdminUser.password)).token;
  proveedorToken = (await login(ctx, provider.email, provider.password)).token;
  clienteToken = (await login(ctx, client.email, client.password)).token;
});

after(async () => {
  await ctx.stop();
});

test('Fase 2: crea las carpetas configuradas uploaded y generate al arrancar', async () => {
  const uploaded = await readdir(path.join(ctx.filesDir, 'uploaded'));
  const generated = await readdir(path.join(ctx.filesDir, 'generate'));
  assert.deepEqual(uploaded, []);
  assert.deepEqual(generated, []);
});

test('Fase 2: acepta los formatos permitidos y guarda nombre aleatorio con hash', async () => {
  const extensions = [
    'pdf', 'doc', 'docx', 'xml', 'csv', 'ods', 'odt',
    'jpeg', 'jpg', 'png', 'tif', 'tiff', 'webp',
  ];

  const storageKeys = new Set();
  for (const extension of extensions) {
    const content = sampleForExtension(extension);
    const res = await upload(companyAdminToken, company.id, `archivo.${extension}`, 'application/octet-stream', content);
    assert.equal(res.status, 201, `debe aceptar .${extension}: ${JSON.stringify(res.body)}`);
    assert.equal(res.body.kind, 'uploaded');
    assert.equal(res.body.extension, extension);
    assert.equal(res.body.name, `archivo.${extension}`);
    assert.equal(res.body.size, content.length);
    assert.match(res.body.storageKey, new RegExp(`^uploaded/[a-f0-9]{64}\\.${extension}$`));
    assert.equal(res.body.downloadUrl, `/files/${res.body.id}/download`);
    assert.ok(!storageKeys.has(res.body.storageKey), 'el nombre guardado debe ser único');
    storageKeys.add(res.body.storageKey);

    const diskPath = path.join(ctx.filesDir, res.body.storageKey);
    await access(diskPath);
  }

  assert.equal(await uploadedFileCount(), extensions.length);

  // Dos archivos con el mismo nombre original no se pisan.
  const first = await upload(companyAdminToken, company.id, 'igual.pdf', 'application/pdf', PDF_CONTENT);
  const second = await upload(companyAdminToken, company.id, 'igual.pdf', 'application/pdf', PDF_CONTENT);
  assert.equal(first.status, 201);
  assert.equal(second.status, 201);
  assert.notEqual(first.body.storageKey, second.body.storageKey);
});

test('Fase 2: rechaza extensiones no permitidas, contenido falso y archivos vacíos', async () => {
  const before = await uploadedFileCount();

  const exe = await upload(companyAdminToken, company.id, 'virus.exe', 'application/octet-stream', Buffer.from('MZ demo'));
  assert.equal(exe.status, 415);

  const fakePdf = await upload(companyAdminToken, company.id, 'falso.pdf', 'application/pdf', Buffer.from('MZ esto no es pdf'));
  assert.equal(fakePdf.status, 415);

  const fakePng = await upload(companyAdminToken, company.id, 'falso.png', 'image/png', Buffer.from('texto plano'));
  assert.equal(fakePng.status, 415);

  const fakeDocx = await upload(companyAdminToken, company.id, 'falso.docx', 'application/octet-stream', ZIP_MAGIC);
  assert.equal(fakeDocx.status, 415);

  const noExtension = await upload(companyAdminToken, company.id, 'sinextension', 'application/pdf', PDF_CONTENT);
  assert.equal(noExtension.status, 415);

  const emptyCsv = await upload(companyAdminToken, company.id, 'vacio.csv', 'text/csv', Buffer.alloc(0));
  assert.equal(emptyCsv.status, 400);

  const notMultipart = await api(ctx, 'POST', '/files', {
    token: companyAdminToken,
    companyId: company.id,
    payload: { file: 'no multipart' },
  });
  assert.equal(notMultipart.status, 415);

  assert.equal(await uploadedFileCount(), before, 'no debe quedar archivo parcial tras un rechazo');
  const rows = await (await ctx.app.db.companyPool(company)).query('SELECT count(*)::int AS total FROM files WHERE name LIKE \'falso%\' OR name = \'virus.exe\'');
  assert.equal(rows.rows[0].total, 0);
});

test('Fase 2: rechaza archivos mayores a 10 MB sin dejar restos', async () => {
  const before = await uploadedFileCount();
  const oversized = Buffer.alloc(10 * 1024 * 1024 + 1, 0x41);
  oversized.write('%PDF-', 0, 'latin1');

  const res = await upload(companyAdminToken, company.id, 'grande.pdf', 'application/pdf', oversized);
  assert.equal(res.status, 413);
  assert.equal(await uploadedFileCount(), before);
});

test('Fase 2: descarga y elimina archivos; controla permisos por rol', async () => {
  const created = await upload(companyAdminToken, company.id, 'contrato.pdf', 'application/pdf', PDF_CONTENT);
  assert.equal(created.status, 201);
  const fileId = created.body.id;

  const download = await api(ctx, 'GET', `/files/${fileId}/download`, {
    token: clienteToken,
    companyId: company.id,
  });
  assert.equal(download.status, 200);
  assert.match(download.headers['content-type'], /application\/pdf/);
  assert.match(download.headers['content-disposition'], /contrato\.pdf/);
  assert.deepEqual(download.raw.rawPayload, PDF_CONTENT);

  // El cliente no puede subir ni borrar.
  const clientUpload = await upload(clienteToken, company.id, 'cliente.pdf', 'application/pdf', PDF_CONTENT);
  assert.equal(clientUpload.status, 403);
  const clientDelete = await api(ctx, 'DELETE', `/files/${fileId}`, {
    token: clienteToken,
    companyId: company.id,
  });
  assert.equal(clientDelete.status, 403);

  // El proveedor sí puede subir.
  const providerUpload = await upload(proveedorToken, company.id, 'proveedor.pdf', 'application/pdf', PDF_CONTENT);
  assert.equal(providerUpload.status, 201);

  const diskPath = path.join(ctx.filesDir, created.body.storageKey);
  await access(diskPath);

  const deleted = await api(ctx, 'DELETE', `/files/${fileId}`, {
    token: companyAdminToken,
    companyId: company.id,
  });
  assert.equal(deleted.status, 204);
  await assert.rejects(access(diskPath));

  const missing = await api(ctx, 'GET', `/files/${fileId}/download`, {
    token: companyAdminToken,
    companyId: company.id,
  });
  assert.equal(missing.status, 404);

  const deleteAgain = await api(ctx, 'DELETE', `/files/${fileId}`, {
    token: companyAdminToken,
    companyId: company.id,
  });
  assert.equal(deleteAgain.status, 404);

  const withoutHeader = await api(ctx, 'GET', '/files', { token: companyAdminToken });
  assert.equal(withoutHeader.status, 400);
});

test('Fase 2: genera un PDF con plantilla general en generate y lo deja descargable', async () => {
  // Logo de la empresa (PNG) para la plantilla.
  const logo = await upload(companyAdminToken, company.id, 'logo.png', 'image/png', TINY_PNG);
  assert.equal(logo.status, 201);
  const logoSet = await api(ctx, 'PATCH', `/companies/${company.id}`, {
    token: adminToken,
    payload: { logoFileId: logo.body.id },
  });
  assert.equal(logoSet.status, 200);

  const generated = await api(ctx, 'POST', '/pdf/generate', {
    token: companyAdminToken,
    companyId: company.id,
    payload: {
      title: `Cuenta de cobro ${uniqueValue('pdf')}`,
      subtitle: 'Soporte de pago',
      body: 'Documento de prueba con texto general.',
      sections: [
        {
          heading: 'Datos generales',
          text: 'Resumen del documento.',
          paragraphs: ['Primer párrafo.', 'Segundo párrafo.'],
          items: ['Elemento uno', 'Elemento dos'],
        },
        {
          heading: 'Detalle',
          table: {
            headers: ['Concepto', 'Valor'],
            rows: [
              ['Servicio', '100000'],
              ['Transporte', '25000'],
            ],
          },
        },
      ],
      footer: 'Pie de prueba',
      fileName: 'cuenta_de_cobro',
    },
  });
  assert.equal(generated.status, 201, JSON.stringify(generated.body));
  assert.equal(generated.body.kind, 'generate');
  assert.equal(generated.body.extension, 'pdf');
  assert.equal(generated.body.name, 'cuenta_de_cobro.pdf');
  assert.equal(generated.body.mimeType, 'application/pdf');
  assert.match(generated.body.storageKey, /^generate\/[a-f0-9]{64}\.pdf$/);

  const diskPath = path.join(ctx.filesDir, generated.body.storageKey);
  await access(diskPath);

  const download = await api(ctx, 'GET', `/files/${generated.body.id}/download`, {
    token: companyAdminToken,
    companyId: company.id,
  });
  assert.equal(download.status, 200);
  assert.match(download.headers['content-type'], /application\/pdf/);
  assert.equal(download.raw.rawPayload.subarray(0, 5).toString('latin1'), '%PDF-');

  const generatedList = await api(ctx, 'GET', '/files?kind=generate', {
    token: companyAdminToken,
    companyId: company.id,
  });
  assert.equal(generatedList.status, 200);
  assert.ok(generatedList.body.some((file) => file.id === generated.body.id));
  assert.ok(generatedList.body.every((file) => file.kind === 'generate'));

  // El proveedor también puede generar; el cliente no.
  const providerPdf = await api(ctx, 'POST', '/pdf/generate', {
    token: proveedorToken,
    companyId: company.id,
    payload: { title: 'Informe proveedor' },
  });
  assert.equal(providerPdf.status, 201);

  const clientPdf = await api(ctx, 'POST', '/pdf/generate', {
    token: clienteToken,
    companyId: company.id,
    payload: { title: 'No permitido' },
  });
  assert.equal(clientPdf.status, 403);

  const withoutHeader = await api(ctx, 'POST', '/pdf/generate', {
    token: companyAdminToken,
    payload: { title: 'Sin empresa' },
  });
  assert.equal(withoutHeader.status, 400);
});
