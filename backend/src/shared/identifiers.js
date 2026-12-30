const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATABASE_NAME_PATTERN = /^[a-z][a-z0-9_]{0,62}$/;

export function isUuid(value) {
  return typeof value === 'string' && UUID_PATTERN.test(value);
}

export function assertDatabaseName(name) {
  if (typeof name !== 'string' || !DATABASE_NAME_PATTERN.test(name)) {
    throw new Error(`Nombre de base de datos no válido: ${name}`);
  }
}

export function quoteIdentifier(name) {
  return `"${String(name).replace(/"/g, '""')}"`;
}
