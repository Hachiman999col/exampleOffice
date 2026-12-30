import type { RouteConfig } from '../../../shared/core/types/router';

export const NAVIGATION_ROUTE: RouteConfig = {
  path: '/navigation',
  label: 'Navegación',
  roles: ['Administrador'],
  tag: 'navigation-page',
  load: () => import('./index'),
};
