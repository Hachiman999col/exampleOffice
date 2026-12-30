import { parseArgs } from 'node:util';
import { buildApp } from '../app.js';
import { bootstrapDatabase } from '../db/bootstrap.js';
import { ROLES } from '../shared/roles.js';
import { createUser } from '../modules/users/users.service.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const USAGE = `Crea un administrador del sistema (sin empresa) directamente en la base de datos.

Uso:
  npm run create-admin -- --email "admin@exampleoffice.com" --password "claveSegura123" --document "12345678A"

Obligatorios:
  --email         Correo del usuario
  --password      Contraseña (mínimo 8 caracteres)
  --document      Número de documento del usuario

Opcionales:
  --name          Nombre del usuario (por defecto, Admin)
  --lastName      Apellido del usuario (por defecto, Principal)
  --typeDocument  Tipo de documento (por defecto, DNI)
  --addres        Dirección del usuario (por defecto, vacío)
  --help          Muestra esta ayuda`;

function readArguments() {
  let values;
  try {
    ({ values } = parseArgs({
      args: process.argv.slice(2),
      options: {
        email: { type: 'string' },
        password: { type: 'string' },
        name: { type: 'string' },
        lastName: { type: 'string' },
        typeDocument: { type: 'string' },
        document: { type: 'string' },
        addres: { type: 'string' },
        help: { type: 'boolean', short: 'h' },
      },
      strict: true,
      allowPositionals: false,
    }));
  } catch (err) {
    throw new Error(`${err.message}\n\n${USAGE}`);
  }
  return values;
}

function validateArguments(values) {
  const missing = ['email', 'password', 'document'].filter((key) => !values[key] || !values[key].trim());
  if (missing.length > 0) {
    throw new Error(`Faltan argumentos: ${missing.map((key) => `--${key}`).join(', ')}\n\n${USAGE}`);
  }
  if (!EMAIL_PATTERN.test(values.email.trim())) {
    throw new Error('El correo no es válido.');
  }
  if (values.password.length < 8) {
    throw new Error('La contraseña debe tener al menos 8 caracteres.');
  }
}

async function createSystemAdmin(values) {
  const app = buildApp({ logger: false });

  try {
    await app.ready();
    await bootstrapDatabase(app);

    const user = await createUser(app, {
      name: values.name?.trim() || 'Admin',
      lastName: values.lastName?.trim() || 'Principal',
      Rol: ROLES.SYSTEM_ADMIN,
      units: [],
      notifications: [],
      email: values.email.trim(),
      typeDocument: values.typeDocument?.trim() || 'DNI',
      document: values.document.trim(),
      addres: values.addres?.trim() ?? '',
      password: values.password,
      companies: [],
      active: true,
    });

    console.log('Administrador del sistema creado:');
    console.log(
      JSON.stringify(
        {
          id: user.id,
          name: user.name,
          lastName: user.lastName,
          Rol: user.Rol,
          email: user.email,
          companies: user.companies,
        },
        null,
        2
      )
    );
    console.log('\nYa puedes iniciar sesión con POST /auth/login.');
  } finally {
    await app.close().catch(() => {});
  }
}

async function main() {
  try {
    const values = readArguments();
    if (values.help) {
      console.log(USAGE);
      return;
    }
    validateArguments(values);
    await createSystemAdmin(values);
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exitCode = 1;
  }
}

await main();
