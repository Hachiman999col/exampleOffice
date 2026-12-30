import type { RouteConfig } from '../../../shared/core/types/router';

export const MY_INVITATIONS_ROUTE: RouteConfig = {
  path: '/my-invitations',
  label: 'Mis invitaciones',
  roles: ['cliente'],
  tag: 'my-invitations-page',
  load: () => import('./index'),
};
