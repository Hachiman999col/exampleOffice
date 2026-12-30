import type { RouteConfig } from '../../../shared/core/types/router';

export const LOGS_ROUTE: RouteConfig = {
  path: '/logs',
  label: 'Logs',
  roles: ['admin'],
  tag: 'logs-page',
  load: () => import('./index'),
};
