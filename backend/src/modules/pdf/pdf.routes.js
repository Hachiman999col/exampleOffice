import { ROLES } from '../../shared/roles.js';
import { companyForRequest } from '../../shared/company-scope.js';
import { generatePdfDocument } from './pdf.service.js';

const tableSchema = {
  type: 'object',
  properties: {
    headers: { type: 'array', items: { type: 'string' }, maxItems: 20 },
    rows: {
      type: 'array',
      maxItems: 2000,
      items: { type: 'array', items: { type: 'string' }, maxItems: 20 },
    },
  },
  additionalProperties: false,
};

const sectionSchema = {
  type: 'object',
  properties: {
    heading: { type: 'string', maxLength: 300 },
    text: { type: 'string', maxLength: 20000 },
    paragraphs: { type: 'array', items: { type: 'string', maxLength: 5000 }, maxItems: 200 },
    items: { type: 'array', items: { type: 'string', maxLength: 2000 }, maxItems: 500 },
    table: tableSchema,
  },
  additionalProperties: false,
};

const generateBody = {
  type: 'object',
  properties: {
    title: { type: 'string', minLength: 1, maxLength: 300 },
    subtitle: { type: 'string', maxLength: 300 },
    body: { type: 'string', maxLength: 50000 },
    sections: { type: 'array', items: sectionSchema, maxItems: 100 },
    footer: { type: 'string', maxLength: 300 },
    fileName: { type: 'string', maxLength: 200 },
  },
  required: ['title'],
  additionalProperties: false,
};

export default async function pdfRoutes(app) {
  app.addHook('onRequest', app.authenticate);
  app.addHook('preHandler', app.resolveCompany);

  app.post(
    '/generate',
    {
      schema: { body: generateBody },
      preHandler: app.requireRole(ROLES.COMPANY_ADMIN, ROLES.PROVIDER),
    },
    async (request, reply) => {
      const company = companyForRequest(request);
      const pool = await app.db.companyPool(company);
      const file = await generatePdfDocument({
        company,
        pool,
        ...request.body,
      });
      return reply.code(201).send(file);
    }
  );
}
