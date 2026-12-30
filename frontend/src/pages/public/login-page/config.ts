import type { RouteConfig } from '../../../shared/core/types/router';

export const LOGIN_ROUTE: RouteConfig = {
  path: '/login',
  access: 'public',
  label: 'Iniciar sesión',
  tag: 'login-page',
  load: () => import('./index'),
  redirectIfAuthenticated: '/',
};
