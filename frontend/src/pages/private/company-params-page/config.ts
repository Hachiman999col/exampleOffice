import type { RouteConfig } from '../../../shared/core/types/router';

export const COMPANY_PARAMS_ROUTE: RouteConfig = {
  path: '/company-params',
  label: 'Parámetros',
  roles: ['Administrador'],
  tag: 'company-params-page',
  load: () => import('./index'),
};
