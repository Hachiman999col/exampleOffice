import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import pg from 'pg';
import { hashPassword } from '../src/shared/passwords.js';
import { backendRoot } from './helpers.js';

const { Pool, Client } = pg;

const DB = {
  host: '127.0.0.1',
  port: 5432,
  user: 'postgres',
  password: 'postgres',
};

test('Fase 7: las migraciones arrancan sobre una base existente sin perder datos', async () => {
  const generalDb = `gestion_legacy_${process.pid}_${Date.now().toString(36)}`;
  const suffix = `${process.pid}_${Date.now().toString(36)}`;
  const companyDb = `empresa_legacy_${suffix}`.slice(0, 60);
  const companyId = randomUUID();
  const userId = randomUUID();
  const legacyFileId = randomUUID();
  const legacyFormId = randomUUID();
  const legacySectionId = randomUUID();
  const legacyParamId = randomUUID();
  const filesDir = await mkdtemp(path.join(os.tmpdir(), 'exampleoffice-legacy-'));

  const admin = new Pool({ ...DB, database: 'postgres' });

  async function applyFiles(client, dir, names) {
    await client.query(
      `CREATE TABLE IF NOT EXISTS "schemaMigrations" (
        name text PRIMARY KEY,
        "appliedAt" timestamptz NOT NULL DEFAULT now()
      )`
    );
    for (const name of names) {
      const sql = await readFile(path.join(backendRoot, 'src/db/migrations', dir, name), 'utf8');
      await client.query(sql);
      await client.query('INSERT INTO "schemaMigrations" (name) VALUES ($1)', [name]);
    }
  }

  let app;
  try {
    await admin.query(`DROP DATABASE IF EXISTS "${generalDb}" WITH (FORCE)`);
    await admin.query(`CREATE DATABASE "${generalDb}"`);
    await admin.query(`DROP DATABASE IF EXISTS "${companyDb}" WITH (FORCE)`);
    await admin.query(`CREATE DATABASE "${companyDb}"`);

    const general = new Client({ ...DB, database: generalDb });
    await general.connect();
    await applyFiles(general, 'general', [
      '001_companies.sql',
      '002_users.sql',
      '003_system_events.sql',
    ]);

    // Datos con el esquema anterior: usuario con una sola empresa (columna company).
    await general.query(
      `INSERT INTO companies (id, name, slug, "dbName") VALUES ($1, $2, $3, $4)`,
      [companyId, 'Empresa Legado', `legacy_${suffix}`.slice(0, 48), companyDb]
    );
    const passwordHash = await hashPassword('Password123');
    await general.query(
      `INSERT INTO users (id, name, "lastName", "Rol", email, "typeDocument", document, password, company)
       VALUES ($1, 'Usuario', 'Legado', 'Administrador', $2, 'CC', 'LEG-1', $3, $4)`,
      [userId, `legacy_${suffix}@test.local`, passwordHash, companyId]
    );
    await general.end();

    const companyClient = new Client({ ...DB, database: companyDb });
    await companyClient.connect();
    await applyFiles(companyClient, 'company', [
      '001_files.sql',
      '002_form_params.sql',
      '003_form_sections.sql',
      '004_form_inputs.sql',
      '005_last_update_triggers.sql',
      '006_form_rename_and_params.sql',
    ]);

    // Datos previos en la base de la empresa.
    await companyClient.query(
      `INSERT INTO files (id, name, "storageKey", "mimeType", size)
       VALUES ($1, 'viejo.pdf', $2, 'application/pdf', 10)`,
      [legacyFileId, `${companyId}/viejo`]
    );
    await companyClient.query(
      `INSERT INTO form (id, name, "logName", "userId") VALUES ($1, 'Formulario viejo', 'form_viejo', $2)`,
      [legacyFormId, userId]
    );
    await companyClient.query(
      `INSERT INTO "formSections" (id, name, "logName", "codeSection") VALUES ($1, 'Sección vieja', 'sec_vieja', 'sec_old')`,
      [legacySectionId]
    );
    await companyClient.query(
      `INSERT INTO "formInputs" (name, label, type) VALUES ('campoViejo', 'Campo viejo', 'text')`
    );
    await companyClient.query(
      `INSERT INTO params (id, type, name) VALUES ($1, 'documentType', 'Tipo viejo')`,
      [legacyParamId]
    );
    await companyClient.end();

    process.env.DB_HOST = DB.host;
    process.env.DB_PORT = String(DB.port);
    process.env.DB_USER = DB.user;
    process.env.DB_PASSWORD = DB.password;
    process.env.DB_GENERAL_NAME = generalDb;
    process.env.JWT_SECRET ||= 'test_secret_que_tiene_mas_de_32_caracteres_para_firmar';
    process.env.SCHEDULER_ENABLED = 'false';
    process.env.FILES_DIR = filesDir;

    const { buildApp } = await import('../src/app.js');
    const { bootstrapDatabase } = await import('../src/db/bootstrap.js');

    app = buildApp({ logger: false });
    await app.ready();
    await bootstrapDatabase(app);

    // Migraciones nuevas aplicadas.
    const appliedGeneral = await app.db.general.query('SELECT name FROM "schemaMigrations"');
    const generalNames = appliedGeneral.rows.map((row) => row.name);
    for (const expected of [
      '004_roles_multiempresa.sql',
      '005_navigation_and_params.sql',
      '006_invitation_directory.sql',
    ]) {
      assert.ok(generalNames.includes(expected), `falta migración general ${expected}`);
    }

    // La empresa y el usuario se conservan; el usuario pasa a userCompanies.
    const company = await app.db.getCompany(companyId);
    assert.ok(company);
    assert.equal(company.name, 'Empresa Legado');
    assert.equal(company.legalName, null);
    assert.equal(company.mainResponsible, null);

    const userRes = await app.db.general.query(
      'SELECT id, email, "Rol", active FROM users WHERE id = $1',
      [userId]
    );
    assert.equal(userRes.rowCount, 1);
    assert.equal(userRes.rows[0].Rol, 'Administrador');

    const columns = await app.db.general.query(
      `SELECT column_name FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'company'`
    );
    assert.equal(columns.rowCount, 0, 'la columna users.company debe eliminarse tras migrar');

    const membership = await app.db.general.query(
      'SELECT 1 FROM "userCompanies" WHERE "userId" = $1 AND "companyId" = $2',
      [userId, companyId]
    );
    assert.equal(membership.rowCount, 1);

    // Datos de la empresa migrados.
    const pool = await app.db.companyPool(company);
    const appliedCompany = await pool.query('SELECT name FROM "schemaMigrations"');
    const companyNames = appliedCompany.rows.map((row) => row.name);
    assert.ok(companyNames.includes('007_files_kind_extension.sql'));
    assert.ok(companyNames.includes('010_form_relations.sql'));
    assert.ok(companyNames.includes('011_invitations.sql'));

    const oldFile = await pool.query(
      'SELECT name, kind, extension, "storageKey" FROM files WHERE id = $1',
      [legacyFileId]
    );
    assert.equal(oldFile.rowCount, 1);
    assert.equal(oldFile.rows[0].name, 'viejo.pdf');
    assert.equal(oldFile.rows[0].kind, 'uploaded');
    assert.equal(oldFile.rows[0].extension, 'pdf');
    assert.equal(oldFile.rows[0].storageKey, `${companyId}/viejo`);

    const oldForm = await pool.query('SELECT name FROM form WHERE id = $1', [legacyFormId]);
    assert.equal(oldForm.rowCount, 1);
    assert.equal(oldForm.rows[0].name, 'Formulario viejo');

    const oldSection = await pool.query(
      'SELECT name, "formId" FROM "formSections" WHERE id = $1',
      [legacySectionId]
    );
    assert.equal(oldSection.rowCount, 1);
    assert.equal(oldSection.rows[0].formId, null);

    const oldInput = await pool.query(`SELECT name FROM "formInputs" WHERE name = 'campoViejo'`);
    assert.equal(oldInput.rowCount, 1);
    const paramsTable = await pool.query(
      `SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'params'`
    );
    assert.equal(paramsTable.rowCount, 0, 'params de la empresa debe renombrarse a companyParams');

    const oldParam = await pool.query('SELECT type, name FROM "companyParams" WHERE id = $1', [
      legacyParamId,
    ]);
    assert.equal(oldParam.rowCount, 1);
    assert.equal(oldParam.rows[0].name, 'Tipo viejo');

    // Semilla del formulario de ejemplo para empresas existentes.
    const example = await pool.query(
      `SELECT id FROM form WHERE "logName" = 'datos_empresa_cuenta_cobro'`
    );
    assert.equal(example.rowCount, 1);
    const exampleSections = await pool.query(
      'SELECT count(*)::int AS total FROM "formSections" WHERE "formId" = $1',
      [example.rows[0].id]
    );
    assert.equal(exampleSections.rows[0].total, 2);

    // Constraint de roles activo para escrituras nuevas.
    await assert.rejects(
      app.db.general.query(
        `INSERT INTO users (name, "lastName", "Rol", email, "typeDocument", document, password)
         VALUES ('Mal', 'Rol', 'otro', $1, 'CC', 'X', 'hash')`,
        [`bad_${suffix}@test.local`]
      ),
      (err) => err.code === '23514'
    );

    // El usuario migrado puede iniciar sesión con su contraseña anterior.
    const login = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email: `legacy_${suffix}@test.local`, password: 'Password123' },
    });
    assert.equal(login.statusCode, 200);
    const body = login.json();
    assert.equal(body.user.Rol, 'Administrador');
    assert.deepEqual(body.user.companies.map((item) => item.id), [companyId]);
  } finally {
    if (app) await app.close().catch(() => {});
    await admin.query(`DROP DATABASE IF EXISTS "${companyDb}" WITH (FORCE)`).catch(() => {});
    await admin.query(`DROP DATABASE IF EXISTS "${generalDb}" WITH (FORCE)`).catch(() => {});
    await admin.end().catch(() => {});
    await rm(filesDir, { recursive: true, force: true }).catch(() => {});
  }
});
