import type { RouteConfig } from '../../../shared/core/types/router';

export const ANALYSIS_ROUTE: RouteConfig = {
  path: '/analysis',
  label: 'Análisis',
  roles: ['proveedor'],
  tag: 'analysis-page',
  load: () => import('./index'),
};
