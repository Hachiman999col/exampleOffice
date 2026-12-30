import fp from 'fastify-plugin';
import pg from 'pg';
import { config } from '../config/index.js';
import { assertDatabaseName } from '../shared/identifiers.js';
import { COMPANY_COLUMNS } from '../modules/companies/companies.columns.js';

const { Pool } = pg;

const basePoolConfig = {
  host: config.db.host,
  port: config.db.port,
  user: config.db.user,
  password: config.db.password,
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
};


export default fp(
  async (app) => {
    const general = new Pool({ ...basePoolConfig, database: config.db.generalName });
    general.on('error', (err) => app.log.error({ err }, 'Error inesperado en el pool general de PostgreSQL'));

    const companyPools = new Map();

    app.decorate('db', {
      general,

      async getCompany(companyId) {
        const { rows } = await general.query(`SELECT ${COMPANY_COLUMNS} FROM companies WHERE id = $1`, [companyId]);
        return rows[0] ?? null;
      },

      // Cada empresa usa su propio pool contra su propia base de datos.
      async companyPool(company) {
        let pool = companyPools.get(company.id);
        if (!pool) {
          assertDatabaseName(company.dbName);
          pool = new Pool({ ...basePoolConfig, database: company.dbName });
          pool.on('error', (err) =>
            app.log.error({ err, companyId: company.id }, 'Error inesperado en el pool de la empresa')
          );
          companyPools.set(company.id, pool);
        }
        return pool;
      },

      async removeCompanyPool(companyId) {
        const pool = companyPools.get(companyId);
        if (!pool) return;
        companyPools.delete(companyId);
        await pool.end().catch((err) => app.log.error({ err, companyId }, 'Error al cerrar el pool de la empresa'));
      },

      async close() {
        const pools = [...companyPools.values()];
        companyPools.clear();
        await Promise.allSettled(pools.map((pool) => pool.end()));
        await general.end();
      },
    });

    app.addHook('onClose', async () => {
      await app.db.close();
    });
  },
  { name: 'db' }
);
