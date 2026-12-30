import type { RouteConfig } from '../../../shared/core/types/router';

export const RECOVER_PASSWORD_ROUTE: RouteConfig = {
  path: '/recoverPassword',
  access: 'public',
  label: 'Recuperar contraseña',
  tag: 'recover-password-page',
  load: () => import('./index'),
};
