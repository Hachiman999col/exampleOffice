import { getNavigation } from './menu.service.js';

export default async function navigationRoutes(app) {
  app.addHook('onRequest', app.authenticate);

  app.get('/', async (request) => {
    return getNavigation(app, request.currentUser.Rol);
  });
}
