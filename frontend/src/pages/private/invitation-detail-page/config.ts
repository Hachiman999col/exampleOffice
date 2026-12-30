import type { RouteConfig } from '../../../shared/core/types/router';

export const INVITATION_DETAIL_ROUTE: RouteConfig = {
  path: '/invitations/:id',
  label: 'Detalle de invitación',
  roles: ['proveedor'],
  tag: 'invitation-detail-page',
  load: () => import('./index'),
};
