import type { RouteConfig } from '../../../shared/core/types/router';

export const FORM_OTP_ROUTE: RouteConfig = {
  path: '/form/:uuid',
  access: 'public',
  label: 'Acceso al formulario',
  tag: 'form-otp-page',
  load: () => import('./index'),
};
