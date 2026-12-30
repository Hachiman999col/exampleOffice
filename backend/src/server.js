import { buildApp } from './app.js';
import { config } from './config/index.js';
import { bootstrapDatabase } from './db/bootstrap.js';
import { startScheduler } from './background/scheduler.js';

const app = buildApp();
let scheduler = { stop() {} };
let closing = false;

async function shutdown(signal) {
  if (closing) return;
  closing = true;
  app.log.info({ signal }, 'Cerrando servidor');
  scheduler.stop();
  try {
    await app.close();
  } catch (err) {
    app.log.error(err);
  }
  process.exit(0);
}

try {
  await app.ready();
  await bootstrapDatabase(app);
  scheduler = startScheduler(app);
  await app.listen({ port: config.port, host: config.host });
} catch (err) {
  app.log.error(err);
  scheduler.stop();
  await app.close().catch(() => {});
  process.exit(1);
}

process.once('SIGINT', () => {
  void shutdown('SIGINT');
});
process.once('SIGTERM', () => {
  void shutdown('SIGTERM');
});
