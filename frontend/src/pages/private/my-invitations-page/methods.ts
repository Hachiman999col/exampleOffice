import type { InvitationListItem } from '../../../shared/core/api/types';
import type { MyInvitationRow } from './types';

export function shortUuid(value: string, size = 8): string {
  const text = String(value ?? '');
  return text.length > size ? `${text.slice(0, size)}…` : text;
}

export function mapMyInvitationRow(item: InvitationListItem): MyInvitationRow {
  return {
    ...item,
    formCode: shortUuid(item.typeForm),
    invitationCode: shortUuid(item.id),
  };
}
