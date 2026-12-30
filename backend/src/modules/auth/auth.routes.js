import { loginUser } from './auth.service.js';
import { getUser } from '../users/users.service.js';

const loginBody = {
  type: 'object',
  properties: {
    email: { type: 'string', format: 'email', maxLength: 320 },
    password: { type: 'string', minLength: 1, maxLength: 200 },
  },
  required: ['email', 'password'],
  additionalProperties: false,
};

export default async function authRoutes(app) {
  app.post('/login', { schema: { body: loginBody } }, async (request, reply) => {
    const user = await loginUser(app, request.body);
    const token = await reply.jwtSign({ sub: user.id });
    return { token, user };
  });

  app.get('/me', { onRequest: [app.authenticate] }, async (request) => {
    return getUser(app, request.currentUser.id);
  });
}
