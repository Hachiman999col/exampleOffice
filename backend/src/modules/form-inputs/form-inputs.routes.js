import { companyForRequest } from '../../shared/company-scope.js';
import { ROLES } from '../../shared/roles.js';
import {
  createFormInput,
  deleteFormInput,
  getFormInput,
  listFormInputs,
  updateFormInput,
} from './form-inputs.service.js';
import { idParams } from '../../shared/schemas.js';

const fields = {
  name: { type: 'string', minLength: 1, maxLength: 200 },
  label: { type: 'string', minLength: 1, maxLength: 200 },
  description: { type: ['string', 'null'], maxLength: 2000 },
  type: { type: 'string', minLength: 1, maxLength: 50 },
  optionParam: { type: ['string', 'null'], maxLength: 2000 },
  active: { type: 'boolean' },
  requiered: { type: 'boolean' },
  hiddenValidationName: { type: ['string', 'null'], maxLength: 200 },
  // Reglas mínimas: [{ type: 'minLength' | 'maxLength' | 'pattern' | 'min' | 'max', value }].
  nameValidations: {},
  sectionId: { type: 'string', format: 'uuid' },
  order: { type: 'integer', minimum: 0 },
};

const createBody = {
  type: 'object',
  properties: fields,
  required: ['name', 'label', 'type', 'sectionId'],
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
  properties: { sectionId: { type: 'string', format: 'uuid' } },
  additionalProperties: false,
};

export default async function formInputsRoutes(app) {
  app.addHook('onRequest', app.authenticate);
  app.addHook('preHandler', app.resolveCompany);
  app.addHook('preHandler', app.requireRole(ROLES.COMPANY_ADMIN));

  const poolFor = async (request) => app.db.companyPool(companyForRequest(request));

  app.get('/', { schema: { querystring: listQuery } }, async (request) => {
    return listFormInputs(await poolFor(request), request.query);
  });

  app.post('/', { schema: { body: createBody } }, async (request, reply) => {
    const item = await createFormInput(await poolFor(request), request.body);
    return reply.code(201).send(item);
  });

  app.get('/:id', { schema: { params: idParams } }, async (request) => {
    return getFormInput(await poolFor(request), request.params.id);
  });

  app.patch('/:id', { schema: { params: idParams, body: updateBody } }, async (request) => {
    return updateFormInput(await poolFor(request), request.params.id, request.body);
  });

  app.delete('/:id', { schema: { params: idParams } }, async (request, reply) => {
    await deleteFormInput(await poolFor(request), request.params.id);
    return reply.code(204).send();
  });
}
