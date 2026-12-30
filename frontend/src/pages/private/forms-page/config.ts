import type { RouteConfig } from '../../../shared/core/types/router';

export const FORMS_ROUTE: RouteConfig = {
  path: '/forms',
  label: 'Formularios',
  roles: ['Administrador'],
  tag: 'forms-page',
  load: () => import('./index'),
};
