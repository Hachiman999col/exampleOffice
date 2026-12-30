import { ROLES } from '../../shared/roles.js';
import {
  createMenuItem,
  deleteMenuItem,
  getMenuItem,
  listMenu,
  updateMenuItem,
} from './menu.service.js';
import { idParams } from '../../shared/schemas.js';

const menuFields = {
  name: { type: 'string', minLength: 1, maxLength: 200 },
  iconName: { type: ['string', 'null'], maxLength: 100 },
  route: { type: 'string', minLength: 1, maxLength: 300 },
  icon: { type: ['string', 'null'], maxLength: 200 },
  isChild: { type: 'boolean' },
  fatherName: { type: ['string', 'null'], maxLength: 200 },
  uuidFather: { type: ['string', 'null'], format: 'uuid' },
  active: { type: 'boolean' },
};

const createBody = {
  type: 'object',
  properties: menuFields,
  required: ['name', 'route'],
  additionalProperties: false,
};

const updateBody = {
  type: 'object',
  properties: menuFields,
  minProperties: 1,
  additionalProperties: false,
};

const listQuery = {
  type: 'object',
  properties: { active: { type: 'boolean' } },
  additionalProperties: false,
};

export default async function menuRoutes(app) {
  app.addHook('onRequest', app.authenticate);
  const readRoles = app.requireRole(ROLES.SYSTEM_ADMIN, ROLES.COMPANY_ADMIN);
  const writeRoles = app.requireRole(ROLES.SYSTEM_ADMIN);

  app.get('/', { preHandler: readRoles, schema: { querystring: listQuery } }, async (request) => {
    return listMenu(app, request.query);
  });

  app.get('/:id', { preHandler: readRoles, schema: { params: idParams } }, async (request) => {
    return getMenuItem(app, request.params.id);
  });

  app.post('/', { preHandler: writeRoles, schema: { body: createBody } }, async (request, reply) => {
    const item = await createMenuItem(app, request.body, request.currentUser.id);
    return reply.code(201).send(item);
  });

  app.patch(
    '/:id',
    { preHandler: writeRoles, schema: { params: idParams, body: updateBody } },
    async (request) => {
      return updateMenuItem(app, request.params.id, request.body, request.currentUser.id);
    }
  );

  app.delete('/:id', { preHandler: writeRoles, schema: { params: idParams } }, async (request, reply) => {
    await deleteMenuItem(app, request.params.id, request.currentUser.id);
    return reply.code(204).send();
  });
}
