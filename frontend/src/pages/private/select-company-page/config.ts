import type { RouteConfig } from '../../../shared/core/types/router';

export const SELECT_COMPANY_ROUTE: RouteConfig = {
  path: '/select-company',
  label: 'Seleccionar empresa',
  roles: ['Administrador', 'proveedor', 'cliente'],
  tag: 'select-company-page',
  load: () => import('./index'),
};
