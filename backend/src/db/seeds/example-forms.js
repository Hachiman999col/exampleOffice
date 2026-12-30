export const EXAMPLE_FORM_LOG_NAME = 'datos_empresa_cuenta_cobro';

const EXAMPLE_SECTIONS = [
  {
    name: 'Datos básicos de la empresa',
    logName: 'datos_basicos_empresa',
    codeSection: 'company_basic_data',
    description: 'Información básica de la empresa.',
    order: 1,
    inputs: [
      {
        name: 'razonSocial',
        label: 'Razón social',
        type: 'text',
        requiered: true,
        order: 1,
        nameValidations: [{ type: 'minLength', value: 2 }, { type: 'maxLength', value: 200 }],
      },
      {
        name: 'nit',
        label: 'NIT',
        type: 'text',
        requiered: true,
        order: 2,
        nameValidations: [{ type: 'pattern', value: '^[0-9-]+$' }],
      },
      {
        name: 'correo',
        label: 'Correo electrónico',
        type: 'email',
        requiered: true,
        order: 3,
        nameValidations: [],
      },
      {
        name: 'direccion',
        label: 'Dirección',
        type: 'text',
        requiered: false,
        order: 4,
        nameValidations: [{ type: 'maxLength', value: 200 }],
      },
      {
        name: 'telefono',
        label: 'Teléfono',
        type: 'text',
        requiered: false,
        order: 5,
        nameValidations: [{ type: 'maxLength', value: 50 }],
      },
      {
        name: 'departamento',
        label: 'Departamento',
        type: 'select',
        optionParam: 'department',
        requiered: true,
        order: 6,
        nameValidations: [],
      },
      {
        name: 'municipio',
        label: 'Municipio',
        type: 'select',
        optionParam: 'municipality',
        requiered: true,
        order: 7,
        nameValidations: [],
      },
    ],
  },
  {
    name: 'Cuenta de cobro',
    logName: 'cuenta_cobro',
    codeSection: 'payment_account',
    description: 'Datos del cobro, justificación y soporte.',
    order: 2,
    inputs: [
      {
        name: 'valor',
        label: 'Valor a cobrar',
        type: 'number',
        requiered: true,
        order: 1,
        nameValidations: [{ type: 'min', value: 0 }],
      },
      {
        name: 'concepto',
        label: 'Concepto',
        type: 'text',
        requiered: true,
        order: 2,
        nameValidations: [{ type: 'maxLength', value: 300 }],
      },
      {
        name: 'justificacion',
        label: 'Justificación del cobro',
        type: 'textarea',
        requiered: true,
        order: 3,
        nameValidations: [{ type: 'minLength', value: 10 }, { type: 'maxLength', value: 1000 }],
      },
      {
        name: 'soporte',
        label: 'Soporte del cobro',
        type: 'file',
        requiered: true,
        order: 4,
        nameValidations: [],
      },
      {
        name: 'banco',
        label: 'Banco',
        type: 'text',
        requiered: false,
        order: 5,
        nameValidations: [{ type: 'maxLength', value: 100 }],
      },
    ],
  },
];

async function resolveCreatorId(app, company, creatorId) {
  if (creatorId) return creatorId;
  if (company.mainResponsible) return company.mainResponsible;

  const admin = await app.db.general.query(
    `SELECT id FROM users WHERE "Rol" = 'admin' ORDER BY "dateCreated" ASC LIMIT 1`
  );
  if (admin.rows[0]) return admin.rows[0].id;

  const member = await app.db.general.query(
    `SELECT "userId" FROM "userCompanies" WHERE "companyId" = $1 ORDER BY "dateCreated" ASC LIMIT 1`,
    [company.id]
  );
  return member.rows[0]?.userId ?? null;
}

// Semilla idempotente: un formulario de ejemplo con dos secciones.
export async function seedExampleForms(app, company, creatorId = null) {
  const pool = await app.db.companyPool(company);

  const existing = await pool.query('SELECT id FROM form WHERE "logName" = $1 LIMIT 1', [
    EXAMPLE_FORM_LOG_NAME,
  ]);
  if (existing.rows[0]) return existing.rows[0].id;

  const userId = await resolveCreatorId(app, company, creatorId);
  if (!userId) return null;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const formRes = await client.query(
      `INSERT INTO form (name, "logName", "userId", active, status)
       VALUES ($1, $2, $3, true, 'active')
       RETURNING id`,
      ['Datos empresa y cuenta de cobro', EXAMPLE_FORM_LOG_NAME, userId]
    );
    const formId = formRes.rows[0].id;

    for (const section of EXAMPLE_SECTIONS) {
      const sectionRes = await client.query(
        `INSERT INTO "formSections" (name, "logName", "codeSection", description, "formId", "order", active)
         VALUES ($1, $2, $3, $4, $5, $6, true)
         RETURNING id`,
        [
          section.name,
          section.logName,
          section.codeSection,
          section.description,
          formId,
          section.order,
        ]
      );
      const sectionId = sectionRes.rows[0].id;

      for (const input of section.inputs) {
        await client.query(
          `INSERT INTO "formInputs"
            (name, label, type, "optionParam", active, requiered, "nameValidations", "sectionId", "order")
           VALUES ($1, $2, $3, $4, true, $5, $6::jsonb, $7, $8)`,
          [
            input.name,
            input.label,
            input.type,
            input.optionParam ?? null,
            input.requiered ?? false,
            JSON.stringify(input.nameValidations ?? []),
            sectionId,
            input.order,
          ]
        );
      }
    }

    await client.query('COMMIT');
    return formId;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
