import type { RouteConfig } from '../../../shared/core/types/router';

export const INVITATIONS_ROUTE: RouteConfig = {
  path: '/invitations',
  label: 'Invitaciones',
  roles: ['proveedor'],
  tag: 'invitations-page',
  load: () => import('./index'),
};
