import { companyForRequest } from '../../shared/company-scope.js';
import { ROLES } from '../../shared/roles.js';
import {
  createFormParam,
  deleteFormParam,
  getFormParam,
  listFormParams,
  updateFormParam,
} from './form-params.service.js';
import { idParams } from '../../shared/schemas.js';

const fields = {
  name: { type: 'string', minLength: 1, maxLength: 200 },
  logName: { type: 'string', minLength: 1, maxLength: 200 },
  userId: { type: 'string', format: 'uuid' },
  active: { type: 'boolean' },
  expirationDate: { type: ['string', 'null'], format: 'date-time' },
  status: { type: 'string', minLength: 1, maxLength: 50 },
};

const createBody = {
  type: 'object',
  properties: fields,
  required: ['name', 'logName', 'userId'],
  additionalProperties: false,
};

const updateBody = {
  type: 'object',
  properties: fields,
  minProperties: 1,
  additionalProperties: false,
};

export default async function formParamsRoutes(app) {
  app.addHook('onRequest', app.authenticate);
  app.addHook('preHandler', app.resolveCompany);
  app.addHook('preHandler', app.requireRole(ROLES.COMPANY_ADMIN));

  const poolFor = async (request) => app.db.companyPool(companyForRequest(request));

  app.get('/', async (request) => {
    return listFormParams(await poolFor(request));
  });

  app.post('/', { schema: { body: createBody } }, async (request, reply) => {
    const item = await createFormParam(await poolFor(request), request.body);
    return reply.code(201).send(item);
  });

  app.get('/:id', { schema: { params: idParams } }, async (request) => {
    return getFormParam(await poolFor(request), request.params.id);
  });

  app.patch('/:id', { schema: { params: idParams, body: updateBody } }, async (request) => {
    return updateFormParam(await poolFor(request), request.params.id, request.body);
  });

  app.delete('/:id', { schema: { params: idParams } }, async (request, reply) => {
    await deleteFormParam(await poolFor(request), request.params.id);
    return reply.code(204).send();
  });
}
