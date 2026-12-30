import type { RouteConfig } from '../../../shared/core/types/router';

export const FORM_COMPLETE_ROUTE: RouteConfig = {
  path: '/form/:uuid/complete',
  access: 'public',
  label: 'Completar formulario',
  tag: 'form-complete-page',
  load: () => import('./index'),
};
