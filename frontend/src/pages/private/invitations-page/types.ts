import type {
  AnalysisStatus,
  FormStatus,
  FormSummary,
  InvitationListItem,
} from '../../../shared/core/api/types';

export type InvitationRow = InvitationListItem & {
  formName: string;
  clientLabel: string;
};

export type InvitationAction = 'view' | 'otp';

export interface InvitationActionDetail {
  action: InvitationAction;
  row: InvitationRow;
}

export type InvitationModalMode = 'create' | 'result' | null;

export interface InvitationOtpResult {
  invitationId: string;
  url: string;
  otp: string;
  expiresAt: string;
}

export type InvitationFormOption = Pick<FormSummary, 'id' | 'name' | 'logName' | 'active'>;

export type InvitationStatus = FormStatus | AnalysisStatus | null;
