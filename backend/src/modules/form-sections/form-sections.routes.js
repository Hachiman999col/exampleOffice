import { companyForRequest } from '../../shared/company-scope.js';
import { ROLES } from '../../shared/roles.js';
import {
  createFormSection,
  deleteFormSection,
  getFormSection,
  listFormSections,
  updateFormSection,
} from './form-sections.service.js';
import { idParams } from '../../shared/schemas.js';

const fields = {
  name: { type: 'string', minLength: 1, maxLength: 200 },
  logName: { type: 'string', minLength: 1, maxLength: 200 },
  codeSection: { type: 'string', minLength: 1, maxLength: 100 },
  description: { type: ['string', 'null'], maxLength: 300 },
  formId: { type: 'string', format: 'uuid' },
  order: { type: 'integer', minimum: 0 },
  active: { type: 'boolean' },
};

const createBody = {
  type: 'object',
  properties: fields,
  required: ['name', 'logName', 'codeSection', 'formId'],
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
  properties: { formId: { type: 'string', format: 'uuid' } },
  additionalProperties: false,
};

export default async function formSectionsRoutes(app) {
  app.addHook('onRequest', app.authenticate);
  app.addHook('preHandler', app.resolveCompany);
  app.addHook('preHandler', app.requireRole(ROLES.COMPANY_ADMIN));

  const poolFor = async (request) => app.db.companyPool(companyForRequest(request));

  app.get('/', { schema: { querystring: listQuery } }, async (request) => {
    return listFormSections(await poolFor(request), request.query);
  });

  app.post('/', { schema: { body: createBody } }, async (request, reply) => {
    const item = await createFormSection(await poolFor(request), request.body);
    return reply.code(201).send(item);
  });

  app.get('/:id', { schema: { params: idParams } }, async (request) => {
    return getFormSection(await poolFor(request), request.params.id);
  });

  app.patch('/:id', { schema: { params: idParams, body: updateBody } }, async (request) => {
    return updateFormSection(await poolFor(request), request.params.id, request.body);
  });

  app.delete('/:id', { schema: { params: idParams } }, async (request, reply) => {
    await deleteFormSection(await poolFor(request), request.params.id);
    return reply.code(204).send();
  });
}
