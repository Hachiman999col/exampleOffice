import type { RouteConfig } from '../../../shared/core/types/router';

export const COMPANIES_ROUTE: RouteConfig = {
  path: '/companies',
  label: 'Empresas',
  roles: ['admin'],
  tag: 'companies-page',
  load: () => import('./index'),
};
