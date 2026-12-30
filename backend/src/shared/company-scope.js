import { httpError } from './errors.js';

// La empresa se resuelve con el middleware resolveCompany a partir de x-company-id.
export function companyForRequest(request, forbiddenMessage = 'No tienes acceso a la empresa indicada.') {
  if (!request.currentUser) {
    throw httpError(401, 'Autenticación requerida.');
  }
  if (!request.currentCompany) {
    throw httpError(403, forbiddenMessage);
  }
  return request.currentCompany;
}
