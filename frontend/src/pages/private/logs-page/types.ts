import type { LogEntry } from '../../../shared/core/api/types';

export type LogRow = LogEntry & {
  companyName: string;
  userLabel: string;
  detailText: string;
};
