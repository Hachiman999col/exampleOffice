import cron from 'node-cron';
import { config } from '../config/index.js';
import { processDueSystemEvents } from '../modules/system-events/system-events.service.js';

export function startScheduler(app) {
  if (!config.scheduler.enabled) {
    app.log.info('Planificador de eventos desactivado');
    return { stop() {} };
  }

  const expression = config.scheduler.systemEventsCron;
  if (!cron.validate(expression)) {
    throw new Error(`Expresión cron no válida: "${expression}"`);
  }

  let running = false;

  const task = cron.schedule(
    expression,
    async () => {
      if (running) return;
      running = true;
      try {
        const processed = await processDueSystemEvents(app);
        if (processed > 0) {
          app.log.info({ processed }, 'Eventos del sistema procesados');
        }
      } catch (err) {
        app.log.error({ err }, 'Error al procesar los eventos del sistema');
      } finally {
        running = false;
      }
    },
    { name: 'system-events', timezone: config.scheduler.timezone }
  );

  app.log.info(
    { cron: expression, timezone: config.scheduler.timezone },
    'Planificador de eventos iniciado'
  );

  return {
    stop() {
      task.stop();
    },
  };
}
