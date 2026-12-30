import type { RouteConfig } from '../../../shared/core/types/router';

export const RECOVER_NEW_PASSWORD_ROUTE: RouteConfig = {
  path: '/recoverPassword/:uuid/newPassword',
  access: 'public',
  label: 'Nueva contraseña',
  tag: 'recover-new-password-page',
  load: () => import('./index'),
};
