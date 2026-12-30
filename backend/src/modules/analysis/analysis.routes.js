import { ROLES } from '../../shared/roles.js';
import { companyForRequest } from '../../shared/company-scope.js';
import {
  getAnalysis,
  getAnalysisByInvitation,
  listAnalysis,
  updateAnalysis,
} from './analysis.service.js';
import { idParams } from '../../shared/schemas.js';

const invitationParams = {
  type: 'object',
  properties: { invitationId: { type: 'string', format: 'uuid' } },
  required: ['invitationId'],
};

const listQuery = {
  type: 'object',
  properties: {
    status: { type: 'string', enum: ['pending', 'in_progress', 'finish'] },
    uuidInvitacion: { type: 'string', format: 'uuid' },
    paidTransport: { type: 'boolean' },
    limit: { type: 'integer', minimum: 1, maximum: 500, default: 100 },
    offset: { type: 'integer', minimum: 0, default: 0 },
  },
  additionalProperties: false,
};

const updateBody = {
  type: 'object',
  properties: {
    status: { type: 'string', enum: ['pending', 'in_progress', 'finish'] },
    theme: { type: ['string', 'null'], maxLength: 300 },
    observation: { type: ['string', 'null'], maxLength: 5000 },
    paidTransport: { type: 'boolean' },
  },
  minProperties: 1,
  additionalProperties: false,
};

export default async function analysisRoutes(app) {
  app.addHook('onRequest', app.authenticate);
  app.addHook('preHandler', app.resolveCompany);

  const readRoles = app.requireRole(ROLES.COMPANY_ADMIN, ROLES.PROVIDER);
  const writeRoles = app.requireRole(ROLES.PROVIDER);

  const poolFor = async (request) => app.db.companyPool(companyForRequest(request));

  app.get('/', { preHandler: readRoles, schema: { querystring: listQuery } }, async (request) => {
    return listAnalysis(await poolFor(request), request.query);
  });

  app.get(
    '/invitation/:invitationId',
    { preHandler: readRoles, schema: { params: invitationParams } },
    async (request) => {
      return getAnalysisByInvitation(await poolFor(request), request.params.invitationId);
    }
  );

  app.get('/:id', { preHandler: readRoles, schema: { params: idParams } }, async (request) => {
    return getAnalysis(await poolFor(request), request.params.id);
  });

  app.patch(
    '/:id',
    { preHandler: writeRoles, schema: { params: idParams, body: updateBody } },
    async (request) => {
      const company = companyForRequest(request);
      return updateAnalysis(app, await app.db.companyPool(company), request.params.id, request.body, {
        actorId: request.currentUser.id,
        companyId: company.id,
      });
    }
  );
}
