import { ROLES } from '../../shared/roles.js';
import { createUser, deleteUser, getUser, listUsers, updateUser } from './users.service.js';

const userIdParams = {
  type: 'object',
  properties: { id: { type: 'string', format: 'uuid' } },
  required: ['id'],
};

const userProperties = {
  name: { type: 'string', minLength: 1, maxLength: 200 },
  lastName: { type: 'string', minLength: 1, maxLength: 200 },
  Rol: { type: 'string', minLength: 1, maxLength: 100 },
  // Su formato no está definido todavía; se guardan como jsonb.
  units: {},
  notifications: {},
  email: { type: 'string', format: 'email', maxLength: 320 },
  typeDocument: { type: 'string', minLength: 1, maxLength: 50 },
  document: { type: 'string', minLength: 1, maxLength: 50 },
  addres: { type: 'string', maxLength: 500 },
  active: { type: 'boolean' },
  password: { type: 'string', minLength: 8, maxLength: 200 },
  companies: {
    type: 'array',
    items: { type: 'string', format: 'uuid' },
    maxItems: 100,
  },
  // Forma anterior de una sola empresa; se acepta por compatibilidad.
  company: { type: 'string', format: 'uuid' },
};

const createUserBody = {
  type: 'object',
  properties: userProperties,
  required: ['name', 'lastName', 'Rol', 'email', 'typeDocument', 'document', 'password'],
  additionalProperties: false,
};

const updateUserBody = {
  type: 'object',
  properties: userProperties,
  minProperties: 1,
  additionalProperties: false,
};

const listUsersQuery = {
  type: 'object',
  properties: {
    company: { type: 'string', format: 'uuid' },
    role: { type: 'string', minLength: 1, maxLength: 100 },
    active: { type: 'boolean' },
    limit: { type: 'integer', minimum: 1, maximum: 500, default: 100 },
    offset: { type: 'integer', minimum: 0, default: 0 },
  },
  additionalProperties: false,
};

export default async function usersRoutes(app) {
  app.addHook('onRequest', app.authenticate);
  app.addHook('preHandler', app.requireRole(ROLES.SYSTEM_ADMIN));

  app.get('/', { schema: { querystring: listUsersQuery } }, async (request) => {
    return listUsers(app, request.query);
  });

  app.post('/', { schema: { body: createUserBody } }, async (request, reply) => {
    const user = await createUser(app, request.body, request.currentUser.id);
    return reply.code(201).send(user);
  });

  app.get('/:id', { schema: { params: userIdParams } }, async (request) => {
    return getUser(app, request.params.id);
  });

  app.patch('/:id', { schema: { params: userIdParams, body: updateUserBody } }, async (request) => {
    return updateUser(app, request.params.id, request.body, request.currentUser.id);
  });

  app.delete('/:id', { schema: { params: userIdParams } }, async (request, reply) => {
    await deleteUser(app, request.params.id, request.currentUser.id);
    return reply.code(204).send();
  });
}
