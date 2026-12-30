import type { RouteConfig } from '../../../shared/core/types/router';

export const LEGAL_INFO_ROUTE: RouteConfig = {
  path: '/legal-info',
  label: 'Información legal',
  roles: ['Administrador'],
  tag: 'legal-info-page',
  load: () => import('./index'),
};
