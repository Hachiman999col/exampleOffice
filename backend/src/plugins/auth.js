import fp from 'fastify-plugin';
import jwt from '@fastify/jwt';
import { config } from '../config/index.js';
import { isUuid } from '../shared/identifiers.js';
import { ROLES } from '../shared/roles.js';
import { findUserById } from '../modules/users/users.service.js';

function sendError(reply, statusCode, error, message) {
  return reply.code(statusCode).send({ statusCode, error, message });
}

export default fp(
  async (app) => {
    app.register(jwt, {
      secret: config.auth.jwtSecret,
      sign: { expiresIn: config.auth.jwtExpiresIn },
    });

    app.decorateRequest('currentUser', null);
    app.decorateRequest('currentCompany', null);

    // preHandler para rutas privadas: valida el Bearer token y carga el usuario actual.
    app.decorate('authenticate', async function authenticate(request, reply) {
      try {
        await request.jwtVerify();
      } catch {
        return sendError(reply, 401, 'Unauthorized', 'Token no válido o ausente.');
      }

      const userId = request.user?.sub;
      if (!userId) {
        return sendError(reply, 401, 'Unauthorized', 'El token no identifica a un usuario.');
      }

      const user = await findUserById(app, userId);
      if (!user || !user.active) {
        return sendError(reply, 401, 'Unauthorized', 'El usuario no existe o está desactivado.');
      }

      request.currentUser = user;
    });

    // Resuelve la empresa de la petición a partir de x-company-id.
    // El admin del sistema puede usar cualquier empresa; los demás deben pertenecer a ella.
    app.decorate('resolveCompany', async function resolveCompany(request, reply) {
      const user = request.currentUser;
      if (!user) {
        return sendError(reply, 401, 'Unauthorized', 'Autenticación requerida.');
      }

      const header = request.headers['x-company-id'];
      const raw = Array.isArray(header) ? header[0] : header;
      if (!raw || !String(raw).trim()) {
        return sendError(reply, 400, 'Bad Request', 'Falta el encabezado x-company-id.');
      }

      const companyId = String(raw).trim().toLowerCase();
      if (!isUuid(companyId)) {
        return sendError(reply, 400, 'Bad Request', 'El encabezado x-company-id no es un UUID válido.');
      }

      const company = await app.db.getCompany(companyId);
      if (!company) {
        return sendError(reply, 403, 'Forbidden', 'No tienes acceso a la empresa indicada.');
      }
      if (!company.active) {
        return sendError(reply, 403, 'Forbidden', 'La empresa no está activa.');
      }

      if (user.Rol !== ROLES.SYSTEM_ADMIN) {
        const { rowCount } = await app.db.general.query(
          'SELECT 1 FROM "userCompanies" WHERE "userId" = $1 AND "companyId" = $2',
          [user.id, company.id]
        );
        if (rowCount === 0) {
          return sendError(reply, 403, 'Forbidden', 'No tienes acceso a la empresa indicada.');
        }
      }

      request.currentCompany = company;
    });

    // Autoriza por rol. El admin del sistema puede entrar a todo.
    app.decorate('requireRole', function requireRole(...roles) {
      return async function checkRole(request, reply) {
        const user = request.currentUser;
        if (!user) {
          return sendError(reply, 401, 'Unauthorized', 'Autenticación requerida.');
        }
        if (user.Rol === ROLES.SYSTEM_ADMIN) return;
        if (!roles.includes(user.Rol)) {
          return sendError(reply, 403, 'Forbidden', 'Tu rol no permite esta acción.');
        }
      };
    });
  },
  { name: 'auth', dependencies: ['db'] }
);
