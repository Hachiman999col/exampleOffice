import type { InvitationListItem } from '../../../shared/core/api/types';

export type MyInvitationRow = InvitationListItem & {
  formCode: string;
  invitationCode: string;
};
