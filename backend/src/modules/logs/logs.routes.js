import { ROLES } from '../../shared/roles.js';
import { getLog, listLogs } from './logs.service.js';
import { idParams } from '../../shared/schemas.js';

const listQuery = {
  type: 'object',
  properties: {
    companyId: { type: 'string', format: 'uuid' },
    userId: { type: 'string', format: 'uuid' },
    action: { type: 'string', maxLength: 100 },
    entity: { type: 'string', maxLength: 100 },
    from: { type: 'string', format: 'date-time' },
    to: { type: 'string', format: 'date-time' },
    limit: { type: 'integer', minimum: 1, maximum: 500, default: 100 },
    offset: { type: 'integer', minimum: 0, default: 0 },
  },
  additionalProperties: false,
};

export default async function logsRoutes(app) {
  app.addHook('onRequest', app.authenticate);
  app.addHook('preHandler', app.requireRole(ROLES.SYSTEM_ADMIN));

  app.get('/', { schema: { querystring: listQuery } }, async (request) => {
    return listLogs(app, request.query);
  });

  app.get('/:id', { schema: { params: idParams } }, async (request) => {
    return getLog(app, request.params.id);
  });
}
