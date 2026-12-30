import type { UpdateAnalysisPayload } from '../../../shared/core/api/types';

export interface MetaItem {
  label: string;
  value: string;
}

export type AnalysisMode = 'save' | 'finish';

export type AnalysisPayloadResult =
  | { ok: true; payload: UpdateAnalysisPayload }
  | { ok: false; error: string };
