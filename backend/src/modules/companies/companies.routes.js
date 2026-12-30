import { ROLES } from '../../shared/roles.js';
import { createCompany, getCompanyById, listCompanies, updateCompany } from './companies.service.js';

const companyIdParams = {
  type: 'object',
  properties: { id: { type: 'string', format: 'uuid' } },
  required: ['id'],
};

const listCompaniesQuery = {
  type: 'object',
  properties: {
    active: { type: 'boolean' },
    limit: { type: 'integer', minimum: 1, maximum: 500, default: 100 },
    offset: { type: 'integer', minimum: 0, default: 0 },
  },
  additionalProperties: false,
};

const createCompanyBody = {
  type: 'object',
  properties: {
    name: { type: 'string', minLength: 1, maxLength: 200 },
    slug: { type: 'string', minLength: 1, maxLength: 64 },
    legalName: { type: ['string', 'null'], maxLength: 300 },
    nit: { type: ['string', 'null'], maxLength: 60 },
  },
  required: ['name'],
  additionalProperties: false,
};

const updateCompanyBody = {
  type: 'object',
  properties: {
    name: { type: 'string', minLength: 1, maxLength: 200 },
    legalName: { type: ['string', 'null'], maxLength: 300 },
    nit: { type: ['string', 'null'], maxLength: 60 },
    active: { type: 'boolean' },
    mainResponsible: { type: ['string', 'null'], format: 'uuid' },
    logoFileId: { type: ['string', 'null'], format: 'uuid' },
  },
  minProperties: 1,
  additionalProperties: false,
};

export default async function companiesRoutes(app) {
  app.addHook('onRequest', app.authenticate);
  app.addHook('preHandler', app.requireRole(ROLES.SYSTEM_ADMIN));

  app.get('/', { schema: { querystring: listCompaniesQuery } }, async (request) => {
    return listCompanies(app, request.query);
  });

  app.get('/:id', { schema: { params: companyIdParams } }, async (request) => {
    return getCompanyById(app, request.params.id);
  });

  app.post('/', { schema: { body: createCompanyBody } }, async (request, reply) => {
    const company = await createCompany(app, request.body, request.currentUser.id);
    return reply.code(201).send(company);
  });

  app.patch(
    '/:id',
    { schema: { params: companyIdParams, body: updateCompanyBody } },
    async (request) => {
      return updateCompany(app, request.params.id, request.body, request.currentUser.id);
    }
  );
}
