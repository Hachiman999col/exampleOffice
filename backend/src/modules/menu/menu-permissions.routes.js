import { ROLES, VALID_ROLES } from '../../shared/roles.js';
import {
  deletePermission,
  listPermissions,
  setPermission,
  updatePermission,
} from './menu.service.js';
import { idParams } from '../../shared/schemas.js';

const listQuery = {
  type: 'object',
  properties: {
    menuId: { type: 'string', format: 'uuid' },
    role: { type: 'string', enum: VALID_ROLES },
  },
  additionalProperties: false,
};

const setBody = {
  type: 'object',
  properties: {
    menuId: { type: 'string', format: 'uuid' },
    role: { type: 'string', enum: VALID_ROLES },
    active: { type: 'boolean' },
  },
  required: ['menuId', 'role'],
  additionalProperties: false,
};

const updateBody = {
  type: 'object',
  properties: { active: { type: 'boolean' } },
  required: ['active'],
  additionalProperties: false,
};

export default async function menuPermissionsRoutes(app) {
  app.addHook('onRequest', app.authenticate);
  const readRoles = app.requireRole(ROLES.SYSTEM_ADMIN, ROLES.COMPANY_ADMIN);
  const writeRoles = app.requireRole(ROLES.SYSTEM_ADMIN);

  app.get('/', { preHandler: readRoles, schema: { querystring: listQuery } }, async (request) => {
    return listPermissions(app, request.query);
  });

  app.post('/', { preHandler: writeRoles, schema: { body: setBody } }, async (request, reply) => {
    const permission = await setPermission(app, request.body, request.currentUser.id);
    return reply.code(201).send(permission);
  });

  app.patch(
    '/:id',
    { preHandler: writeRoles, schema: { params: idParams, body: updateBody } },
    async (request) => {
      return updatePermission(app, request.params.id, request.body, request.currentUser.id);
    }
  );

  app.delete('/:id', { preHandler: writeRoles, schema: { params: idParams } }, async (request, reply) => {
    await deletePermission(app, request.params.id, request.currentUser.id);
    return reply.code(204).send();
  });
}
