import type { RouteConfig } from '../../../shared/core/types/router';

export const USERS_ROUTE: RouteConfig = {
  path: '/users',
  label: 'Usuarios',
  roles: ['admin'],
  tag: 'users-page',
  load: () => import('./index'),
};
