import path from 'node:path';
import { fileURLToPath } from 'node:url';

const backendRoot = fileURLToPath(new URL('../../', import.meta.url));

function positiveNumber(value, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

const filesDir = process.env.FILES_DIR
  ? path.resolve(backendRoot, process.env.FILES_DIR)
  : path.join(backendRoot, 'files');

// Lista separada por comas. Solo se permite el origen local por defecto.
const corsOrigins = (process.env.CORS_ORIGINS || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret || jwtSecret.length < 32) {
  throw new Error(
    'JWT_SECRET es obligatorio y debe tener al menos 32 caracteres. Genera uno con: openssl rand -hex 32'
  );
}

export const config = {
  port: positiveNumber(process.env.PORT, 3000),
  host: process.env.HOST || '127.0.0.1',
  cors: {
    origins: corsOrigins,
  },
  auth: {
    jwtSecret,
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1h',
  },
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: positiveNumber(process.env.DB_PORT, 5432),
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD ?? 'postgres',
    generalName: process.env.DB_GENERAL_NAME || 'gestion_general',
  },
  otp: {
    expiresMinutes: positiveNumber(process.env.OTP_EXPIRES_MINUTES, 15),
    maxAttempts: positiveNumber(process.env.OTP_MAX_ATTEMPTS, 5),
    fillTokenExpiresIn: process.env.FORM_FILL_TOKEN_EXPIRES_IN || '4h',
    // Sin servicio de correo, el código se devuelve a quien lo solicita o al proveedor.
    exposeCode: process.env.OTP_EXPOSE_CODE !== 'false',
  },
  files: {
    dir: filesDir,
    uploadedDir: path.join(filesDir, 'uploaded'),
    generateDir: path.join(filesDir, 'generate'),
    maxFileSizeMb: positiveNumber(process.env.FILE_MAX_SIZE_MB, 10),
    maxFileSizeBytes: positiveNumber(process.env.FILE_MAX_SIZE_MB, 10) * 1024 * 1024,
  },
  scheduler: {
    enabled: process.env.SCHEDULER_ENABLED !== 'false',
    systemEventsCron: process.env.SYSTEM_EVENTS_CRON || '* * * * *',
    timezone: process.env.SCHEDULER_TIMEZONE || 'UTC',
    batchSize: positiveNumber(process.env.SYSTEM_EVENTS_BATCH_SIZE, 20),
    maxAttempts: positiveNumber(process.env.SYSTEM_EVENTS_MAX_ATTEMPTS, 3),
  },
};
