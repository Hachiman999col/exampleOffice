import type { Analysis } from '../../../shared/core/api/types';

export type AnalysisRow = Analysis & {
  invitationCode: string;
  themeLabel: string;
  paidTransportLabel: string;
};
