import { ROLES } from '../../shared/roles.js';
import { companyForRequest } from '../../shared/company-scope.js';
import {
  createCompanyParam,
  deleteCompanyParam,
  effectiveParams,
  getCompanyParam,
  listCompanyParams,
  updateCompanyParam,
} from './company-params.service.js';
import { idParams } from '../../shared/schemas.js';

const fields = {
  type: { type: 'string', minLength: 1, maxLength: 100 },
  name: { type: 'string', minLength: 1, maxLength: 200 },
  label: { type: ['string', 'null'], maxLength: 300 },
  value: { type: ['string', 'null'], maxLength: 300 },
  code: { type: ['string', 'null'], maxLength: 100 },
  parentCode: { type: ['string', 'null'], maxLength: 100 },
  globalParamId: { type: ['string', 'null'], format: 'uuid' },
  active: { type: 'boolean' },
};

const createBody = {
  type: 'object',
  properties: fields,
  required: ['type', 'name'],
  additionalProperties: false,
};

const updateBody = {
  type: 'object',
  properties: fields,
  minProperties: 1,
  additionalProperties: false,
};

const listQuery = {
  type: 'object',
  properties: { type: { type: 'string', maxLength: 100 } },
  additionalProperties: false,
};

export default async function companyParamsRoutes(app) {
  app.addHook('onRequest', app.authenticate);
  app.addHook('preHandler', app.resolveCompany);
  app.addHook('preHandler', app.requireRole(ROLES.COMPANY_ADMIN));

  const poolFor = async (request) => app.db.companyPool(companyForRequest(request));

  app.get('/', { schema: { querystring: listQuery } }, async (request) => {
    return listCompanyParams(await poolFor(request), request.query);
  });

  app.post('/', { schema: { body: createBody } }, async (request, reply) => {
    const company = companyForRequest(request);
    const item = await createCompanyParam(app, await app.db.companyPool(company), request.body, {
      actorId: request.currentUser.id,
      companyId: company.id,
    });
    return reply.code(201).send(item);
  });

  app.get('/:id', { schema: { params: idParams } }, async (request) => {
    return getCompanyParam(await poolFor(request), request.params.id);
  });

  app.patch('/:id', { schema: { params: idParams, body: updateBody } }, async (request) => {
    const company = companyForRequest(request);
    return updateCompanyParam(app, await app.db.companyPool(company), request.params.id, request.body, {
      actorId: request.currentUser.id,
      companyId: company.id,
    });
  });

  app.delete('/:id', { schema: { params: idParams } }, async (request, reply) => {
    const company = companyForRequest(request);
    await deleteCompanyParam(app, await app.db.companyPool(company), request.params.id, {
      actorId: request.currentUser.id,
      companyId: company.id,
    });
    return reply.code(204).send();
  });
}

// GET /params: lista efectiva (global + empresa). Disponible para miembros de la empresa.
export async function paramsRoutes(app) {
  app.addHook('onRequest', app.authenticate);
  app.addHook('preHandler', app.resolveCompany);

  const query = {
    type: 'object',
    properties: {
      type: { type: 'string', maxLength: 100 },
      parentCode: { type: 'string', maxLength: 100 },
    },
    additionalProperties: false,
  };

  app.get('/', { schema: { querystring: query } }, async (request) => {
    const company = companyForRequest(request);
    const pool = await app.db.companyPool(company);
    return effectiveParams(app, pool, request.query);
  });
}
