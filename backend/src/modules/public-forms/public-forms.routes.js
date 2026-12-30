import { readUploadFromRequest } from '../files/files.service.js';
import {
  getFillSession,
  getSession,
  requestOtp,
  updateAnswers,
  uploadPublicFile,
  verifyOtp,
} from './public-forms.service.js';

const uuidParams = {
  type: 'object',
  properties: { uuid: { type: 'string', format: 'uuid' } },
  required: ['uuid'],
};

const verifyBody = {
  type: 'object',
  properties: {
    otp: { type: 'string', pattern: '^\\d{6}$' },
  },
  required: ['otp'],
  additionalProperties: false,
};

const answersBody = {
  type: 'object',
  properties: {
    values: { type: 'object' },
    formStatus: { type: 'string', enum: ['draft', 'finish'] },
  },
  minProperties: 1,
  additionalProperties: false,
};

export default async function publicFormsRoutes(app) {
  app.post('/form/:uuid/otp', { schema: { params: uuidParams } }, async (request) => {
    return requestOtp(app, request.params.uuid);
  });

  app.post(
    '/form/:uuid/verify-otp',
    { schema: { params: uuidParams, body: verifyBody } },
    async (request) => {
      return verifyOtp(app, request.params.uuid, request.body.otp);
    }
  );

  app.get('/form/session', async (request) => {
    return getSession(app, request);
  });

  app.patch(
    '/form/:uuid/answers',
    { schema: { params: uuidParams, body: answersBody } },
    async (request) => {
      return updateAnswers(app, request, request.body);
    }
  );

  app.post('/form/files', async (request, reply) => {
    const session = await getFillSession(app, request);
    const { filename, buffer } = await readUploadFromRequest(request);
    const file = await uploadPublicFile(app, session, { filename, buffer });
    return reply.code(201).send(file);
  });
}
