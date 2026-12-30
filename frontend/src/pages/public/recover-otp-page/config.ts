import type { RouteConfig } from '../../../shared/core/types/router';

export const RECOVER_OTP_ROUTE: RouteConfig = {
  path: '/recoverPassword/:uuid',
  access: 'public',
  label: 'Código de verificación',
  tag: 'recover-otp-page',
  load: () => import('./index'),
};
