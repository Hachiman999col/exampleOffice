import type { RouteConfig } from '../../../shared/core/types/router';

export const PRIVATE_LAYOUT_ROUTE: RouteConfig = {
  path: '/',
  access: 'private',
  tag: 'private-layout',
  load: () => import('./index'),
};
