import { ROLES } from '../../shared/roles.js';
import { companyForRequest } from '../../shared/company-scope.js';
import {
  createInvitation,
  getInvitationDetail,
  listInvitations,
  resendInvitationOtp,
} from './invitations.service.js';
import { idParams } from '../../shared/schemas.js';

const createBody = {
  type: 'object',
  properties: {
    userId: { type: 'string', format: 'uuid' },
    typeForm: { type: 'string', format: 'uuid' },
  },
  required: ['userId', 'typeForm'],
  additionalProperties: false,
};

const listQuery = {
  type: 'object',
  properties: {
    userId: { type: 'string', format: 'uuid' },
    typeForm: { type: 'string', format: 'uuid' },
    active: { type: 'boolean' },
    limit: { type: 'integer', minimum: 1, maximum: 500, default: 100 },
    offset: { type: 'integer', minimum: 0, default: 0 },
  },
  additionalProperties: false,
};

export default async function invitationsRoutes(app) {
  app.addHook('onRequest', app.authenticate);
  app.addHook('preHandler', app.resolveCompany);

  const readRoles = app.requireRole(ROLES.COMPANY_ADMIN, ROLES.PROVIDER, ROLES.CLIENT);
  const createRoles = app.requireRole(ROLES.PROVIDER);

  app.post('/', { preHandler: createRoles, schema: { body: createBody } }, async (request, reply) => {
    const company = companyForRequest(request);
    const invitation = await createInvitation(app, company, request.body, request.currentUser.id);
    return reply.code(201).send(invitation);
  });

  app.post('/:id/otp', { preHandler: createRoles, schema: { params: idParams } }, async (request) => {
    const company = companyForRequest(request);
    return resendInvitationOtp(app, company, request.params.id, request.currentUser.id);
  });

  app.get('/', { preHandler: readRoles, schema: { querystring: listQuery } }, async (request) => {
    const company = companyForRequest(request);
    return listInvitations(app, company, request.currentUser, request.query);
  });

  app.get('/:id', { preHandler: readRoles, schema: { params: idParams } }, async (request) => {
    const company = companyForRequest(request);
    return getInvitationDetail(app, company, request.params.id, request.currentUser);
  });
}
