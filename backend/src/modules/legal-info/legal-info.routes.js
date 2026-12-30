import { ROLES } from '../../shared/roles.js';
import { companyForRequest } from '../../shared/company-scope.js';
import {
  createLegalInfo,
  deleteLegalInfo,
  getLegalInfo,
  listLegalInfo,
  updateLegalInfo,
} from './legal-info.service.js';
import { idParams } from '../../shared/schemas.js';

const linksSchema = {
  type: 'array',
  maxItems: 50,
  items: {
    type: 'object',
    properties: {
      label: { type: 'string', minLength: 1, maxLength: 200 },
      url: { type: 'string', minLength: 1, maxLength: 2000 },
    },
    required: ['label', 'url'],
    additionalProperties: false,
  },
};

const fields = {
  name: { type: 'string', minLength: 1, maxLength: 200 },
  title: { type: 'string', minLength: 1, maxLength: 300 },
  content: { type: 'string', minLength: 1, maxLength: 200000 },
  links: linksSchema,
  file: { type: ['string', 'null'], format: 'uuid' },
  active: { type: 'boolean' },
};

const createBody = {
  type: 'object',
  properties: fields,
  required: ['name', 'title', 'content'],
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
  properties: { active: { type: 'boolean' } },
  additionalProperties: false,
};

export default async function legalInfoRoutes(app) {
  app.addHook('onRequest', app.authenticate);
  app.addHook('preHandler', app.resolveCompany);

  const poolFor = async (request) => app.db.companyPool(companyForRequest(request));
  const writeRoles = app.requireRole(ROLES.COMPANY_ADMIN);

  app.get('/', { schema: { querystring: listQuery } }, async (request) => {
    return listLegalInfo(await poolFor(request), request.query);
  });

  app.get('/:id', { schema: { params: idParams } }, async (request) => {
    return getLegalInfo(await poolFor(request), request.params.id);
  });

  app.post('/', { preHandler: writeRoles, schema: { body: createBody } }, async (request, reply) => {
    const company = companyForRequest(request);
    const item = await createLegalInfo(app, await app.db.companyPool(company), request.body, {
      actorId: request.currentUser.id,
      companyId: company.id,
    });
    return reply.code(201).send(item);
  });

  app.patch(
    '/:id',
    { preHandler: writeRoles, schema: { params: idParams, body: updateBody } },
    async (request) => {
      const company = companyForRequest(request);
      return updateLegalInfo(app, await app.db.companyPool(company), request.params.id, request.body, {
        actorId: request.currentUser.id,
        companyId: company.id,
      });
    }
  );

  app.delete(
    '/:id',
    { preHandler: writeRoles, schema: { params: idParams } },
    async (request, reply) => {
      const company = companyForRequest(request);
      await deleteLegalInfo(app, await app.db.companyPool(company), request.params.id, {
        actorId: request.currentUser.id,
        companyId: company.id,
      });
      return reply.code(204).send();
    }
  );
}
