import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { hashPassword } from '../src/shared/passwords.js';
import { createCompany } from '../src/modules/companies/companies.service.js';

const { Pool } = pg;

export const backendRoot = fileURLToPath(new URL('..', import.meta.url));

const DB = {
  host: '127.0.0.1',
  port: 5432,
  user: 'postgres',
  password: 'postgres',
};

let counter = 0;

export function uniqueValue(prefix = 'valor') {
  counter += 1;
  return `${prefix}_${Date.now().toString(36)}_${process.pid}_${counter}`;
}

export function uniqueEmail(prefix = 'user') {
  return `${uniqueValue(prefix)}@test.local`;
}

export function uniqueDocument() {
  counter += 1;
  return `DOC${Date.now()}${process.pid}${counter}`;
}

export async function startTestApp() {
  const dbName = `gestion_test_${process.pid}_${Date.now().toString(36)}`;
  const admin = new Pool({ ...DB, database: 'postgres' });
  await admin.query(`DROP DATABASE IF EXISTS "${dbName}" WITH (FORCE)`);
  await admin.query(`CREATE DATABASE "${dbName}"`);

  process.env.DB_HOST = DB.host;
  process.env.DB_PORT = String(DB.port);
  process.env.DB_USER = DB.user;
  process.env.DB_PASSWORD = DB.password;
  process.env.DB_GENERAL_NAME = dbName;
  process.env.JWT_SECRET ||= 'test_secret_que_tiene_mas_de_32_caracteres_para_firmar';
  process.env.JWT_EXPIRES_IN = '1h';
  process.env.SCHEDULER_ENABLED = 'false';

  const filesDir = await mkdtemp(path.join(os.tmpdir(), 'exampleoffice-test-'));
  process.env.FILES_DIR = filesDir;

  const { buildApp } = await import('../src/app.js');
  const { bootstrapDatabase } = await import('../src/db/bootstrap.js');

  const app = buildApp({ logger: false });
  await app.ready();
  await bootstrapDatabase(app);

  return {
    app,
    admin,
    dbName,
    filesDir,
    suffix: uniqueValue('t').replace(/[^a-z0-9_]/g, ''),
    async stop() {
      let companyDbs = [];
      try {
        const { rows } = await app.db.general.query('SELECT "dbName" FROM companies');
        companyDbs = rows.map((row) => row.dbName);
      } catch {
        // La base general pudo no haberse creado; se ignora.
      }
      await app.close().catch(() => {});
      for (const name of companyDbs) {
        await admin.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`).catch(() => {});
      }
      await admin.query(`DROP DATABASE IF EXISTS "${dbName}" WITH (FORCE)`).catch(() => {});
      await admin.end().catch(() => {});
      await rm(filesDir, { recursive: true, force: true }).catch(() => {});
    },
  };
}

export async function api(ctx, method, url, { token, companyId, payload, headers } = {}) {
  const requestHeaders = { ...(headers ?? {}) };
  if (token) requestHeaders.authorization = `Bearer ${token}`;
  if (companyId) requestHeaders['x-company-id'] = companyId;

  let body = payload;
  if (payload !== undefined && !Buffer.isBuffer(payload) && typeof payload !== 'string') {
    body = JSON.stringify(payload);
    requestHeaders['content-type'] ??= 'application/json';
  }

  const res = await ctx.app.inject({ method, url, headers: requestHeaders, payload: body });
  let parsed = null;
  if (res.body) {
    try {
      parsed = res.json();
    } catch {
      parsed = res.body;
    }
  }
  return { status: res.statusCode, body: parsed, headers: res.headers, raw: res };
}

export async function login(ctx, email, password) {
  const res = await api(ctx, 'POST', '/auth/login', { payload: { email, password } });
  if (res.status !== 200) {
    throw new Error(`Login falló para ${email}: ${res.status} ${JSON.stringify(res.body)}`);
  }
  return res.body;
}

export async function insertUser(ctx, overrides = {}) {
  const id = randomUUID();
  const password = overrides.password ?? 'Password123';
  const hash = await hashPassword(password);
  const {
    name = 'Usuario',
    lastName = 'Prueba',
    Rol = 'cliente',
    email = uniqueEmail('user'),
    typeDocument = 'CC',
    document = uniqueDocument(),
    addres = '',
    active = true,
    companies = [],
  } = overrides;

  await ctx.app.db.general.query(
    `INSERT INTO users (id, name, "lastName", "Rol", units, notifications, email, "typeDocument", document, addres, password, active)
     VALUES ($1, $2, $3, $4, '[]'::jsonb, '[]'::jsonb, $5, $6, $7, $8, $9, $10)`,
    [id, name, lastName, Rol, email, typeDocument, document, addres, hash, active]
  );
  for (const companyId of companies) {
    await ctx.app.db.general.query(
      'INSERT INTO "userCompanies" ("userId", "companyId") VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [id, companyId]
    );
  }
  return { id, name, lastName, Rol, email, password, companies };
}

export async function seedCompany(ctx, overrides = {}, actorId = null) {
  const suffix = uniqueValue('emp').replace(/[^a-z0-9_]/g, '').slice(0, 30);
  const name = overrides.name ?? `Empresa ${suffix}`;
  const slug = overrides.slug ?? suffix;
  return createCompany(ctx.app, { name, slug, ...overrides }, actorId);
}


export function multipartFile({ filename, contentType, content, field = 'file' }) {
  const boundary = `----test${randomUUID().replace(/-/g, '')}`;
  const head = Buffer.from(
    `--${boundary}\r\nContent-Disposition: form-data; name="${field}"; filename="${filename}"\r\nContent-Type: ${contentType}\r\n\r\n`
  );
  const tail = Buffer.from(`\r\n--${boundary}--\r\n`);
  const data = Buffer.isBuffer(content) ? content : Buffer.from(content);
  return {
    payload: Buffer.concat([head, data, tail]),
    headers: { 'content-type': `multipart/form-data; boundary=${boundary}` },
  };
}

