/**
 * Invitaciones del `cliente`.
 * Reutiliza las llamadas generales; el backend fuerza que la lista y el
 * detalle correspondan solo al usuario autenticado (403 si es de otro).
 */
import { getInvitation, listInvitations } from '../general/general';
import type { ApiCallOptions } from '../config';
import type {
  InvitationDetail,
  InvitationListItem,
  InvitationListQuery,
} from '../types';

export function listMyInvitations(
  query?: Omit<InvitationListQuery, 'userId'>,
  options?: ApiCallOptions,
): Promise<InvitationListItem[]> {
  return listInvitations(query, options);
}

export function getMyInvitation(
  id: string,
  options?: ApiCallOptions,
): Promise<InvitationDetail> {
  return getInvitation(id, options);
}
