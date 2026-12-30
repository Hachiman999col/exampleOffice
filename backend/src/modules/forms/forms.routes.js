import { ROLES } from '../../shared/roles.js';
import { companyForRequest } from '../../shared/company-scope.js';
import { getFormTree, listForms } from './forms.service.js';
import { idParams } from '../../shared/schemas.js';

export default async function formsRoutes(app) {
  app.addHook('onRequest', app.authenticate);
  app.addHook('preHandler', app.resolveCompany);
  app.addHook('preHandler', app.requireRole(ROLES.COMPANY_ADMIN, ROLES.PROVIDER));

  const poolFor = async (request) => app.db.companyPool(companyForRequest(request));

  app.get('/', async (request) => {
    return listForms(await poolFor(request));
  });

  app.get('/:id', { schema: { params: idParams } }, async (request) => {
    return getFormTree(await poolFor(request), request.params.id);
  });
}
