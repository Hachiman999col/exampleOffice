import type { RouteConfig } from '../../../shared/core/types/router';

export const MY_INVITATION_DETAIL_ROUTE: RouteConfig = {
  path: '/my-invitations/:id',
  label: 'Detalle de invitación',
  roles: ['cliente'],
  tag: 'my-invitation-detail-page',
  load: () => import('./index'),
};
