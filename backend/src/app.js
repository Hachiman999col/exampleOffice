import { STATUS_CODES } from 'node:http';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import multipart from '@fastify/multipart';
import { config } from './config/index.js';
import dbPlugin from './plugins/db.js';
import authPlugin from './plugins/auth.js';
import healthRoutes from './modules/health/health.routes.js';
import authRoutes from './modules/auth/auth.routes.js';
import companiesRoutes from './modules/companies/companies.routes.js';
import usersRoutes from './modules/users/users.routes.js';
import filesRoutes from './modules/files/files.routes.js';
import formParamsRoutes from './modules/form-params/form-params.routes.js';
import formSectionsRoutes from './modules/form-sections/form-sections.routes.js';
import formInputsRoutes from './modules/form-inputs/form-inputs.routes.js';
import logsRoutes from './modules/logs/logs.routes.js';
import pdfRoutes from './modules/pdf/pdf.routes.js';
import menuRoutes from './modules/menu/menu.routes.js';
import menuPermissionsRoutes from './modules/menu/menu-permissions.routes.js';
import navigationRoutes from './modules/menu/navigation.routes.js';
import companyParamsRoutes, { paramsRoutes } from './modules/company-params/company-params.routes.js';
import legalInfoRoutes from './modules/legal-info/legal-info.routes.js';
import formsRoutes from './modules/forms/forms.routes.js';
import invitationsRoutes from './modules/invitations/invitations.routes.js';
import publicFormsRoutes from './modules/public-forms/public-forms.routes.js';
import analysisRoutes from './modules/analysis/analysis.routes.js';

export function buildApp(options = {}) {
  const app = Fastify({ logger: options.logger ?? true });

  app.setErrorHandler((error, request, reply) => {
    const statusCode = Number.isInteger(error.statusCode) ? error.statusCode : 500;
    if (statusCode >= 500) {
      request.log.error({ err: error }, 'Error no controlado');
    }
    const body = {
      statusCode,
      error: STATUS_CODES[statusCode] || 'Error',
      message: statusCode >= 500 ? 'Error interno del servidor.' : error.message,
    };
    if (error.errors) body.errors = error.errors;
    reply.code(statusCode).send(body);
  });

  app.register(dbPlugin);
  app.register(authPlugin);
  app.register(cors, {
    origin: config.cors.origins,
    methods: ['GET', 'HEAD', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-company-id'],
    exposedHeaders: ['Content-Disposition'],
  });
  app.register(multipart, {
    limits: {
      files: 1,
      fileSize: config.files.maxFileSizeBytes,
    },
  });

  app.register(healthRoutes);
  app.register(authRoutes, { prefix: '/auth' });
  app.register(companiesRoutes, { prefix: '/companies' });
  app.register(usersRoutes, { prefix: '/users' });
  app.register(filesRoutes, { prefix: '/files' });
  app.register(formParamsRoutes, { prefix: '/form-params' });
  app.register(formSectionsRoutes, { prefix: '/form-sections' });
  app.register(formInputsRoutes, { prefix: '/form-inputs' });
  app.register(logsRoutes, { prefix: '/logs' });
  app.register(pdfRoutes, { prefix: '/pdf' });
  app.register(menuRoutes, { prefix: '/menu' });
  app.register(menuPermissionsRoutes, { prefix: '/menu-permissions' });
  app.register(navigationRoutes, { prefix: '/navigation' });
  app.register(paramsRoutes, { prefix: '/params' });
  app.register(companyParamsRoutes, { prefix: '/company-params' });
  app.register(legalInfoRoutes, { prefix: '/legal-info' });
  app.register(formsRoutes, { prefix: '/forms' });
  app.register(invitationsRoutes, { prefix: '/invitations' });
  app.register(publicFormsRoutes, { prefix: '/public' });
  app.register(analysisRoutes, { prefix: '/analysis' });

  return app;
}
