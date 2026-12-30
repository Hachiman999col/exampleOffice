import { config } from '../../config/index.js';

const handlers = new Map();

export function registerSystemEventHandler(type, handler) {
  if (!type || typeof handler !== 'function') {
    throw new Error('registerSystemEventHandler necesita un tipo y una función.');
  }
  handlers.set(type, handler);
}

registerSystemEventHandler('system.log', async (app, event) => {
  const payload = event.payload;
  const message =
    payload && typeof payload === 'object' && typeof payload.message === 'string'
      ? payload.message
      : 'Evento del sistema';
  app.log.info({ eventId: event.id, payload }, message);
});

export async function scheduleSystemEvent(app, { type, payload = {}, scheduledAt = new Date() }) {
  const { rows } = await app.db.general.query(
    `INSERT INTO "systemEvents" (type, payload, "scheduledAt")
     VALUES ($1, $2::jsonb, $3)
     RETURNING id, type, payload, "scheduledAt", status, attempts, "dateCreated"`,
    [type, JSON.stringify(payload), scheduledAt]
  );
  return rows[0];
}

export async function processDueSystemEvents(app) {
  const client = await app.db.general.connect();
  try {
    await client.query('BEGIN');

    // El bloqueo de filas evita que dos ejecuciones del cron procesen el mismo evento.
    const { rows } = await client.query(
      `SELECT id, type, payload, attempts
       FROM "systemEvents"
       WHERE status = 'pending' AND "scheduledAt" <= now()
       ORDER BY "scheduledAt" ASC
       LIMIT $1
       FOR UPDATE SKIP LOCKED`,
      [config.scheduler.batchSize]
    );

    for (const event of rows) {
      const handler = handlers.get(event.type);
      try {
        if (!handler) {
          throw new Error(`No hay manejador registrado para el evento "${event.type}"`);
        }
        await handler(app, event);
        await client.query(
          `UPDATE "systemEvents"
           SET status = 'done', attempts = attempts + 1, "lastError" = NULL, "processedAt" = now()
           WHERE id = $1`,
          [event.id]
        );
      } catch (err) {
        const failed = event.attempts + 1 >= config.scheduler.maxAttempts;
        const message = err instanceof Error ? err.message : String(err);
        app.log.error({ err, eventId: event.id, type: event.type }, 'Error al procesar un evento del sistema');
        await client.query(
          `UPDATE "systemEvents"
           SET status = $2, attempts = attempts + 1, "lastError" = $3,
               "processedAt" = CASE WHEN $2 = 'failed' THEN now() ELSE NULL END
           WHERE id = $1`,
          [event.id, failed ? 'failed' : 'pending', message.slice(0, 2000)]
        );
      }
    }

    await client.query('COMMIT');
    return rows.length;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
