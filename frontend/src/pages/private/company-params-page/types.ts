import type { CompanyParam, EffectiveParam } from '../../../shared/core/api/types';

export type CompanyParamRow = CompanyParam;
export type EffectiveParamRow = EffectiveParam & { sourceLabel: string };

export type CompanyParamAction = 'edit' | 'delete';

export interface CompanyParamActionDetail {
  action: CompanyParamAction;
  row: CompanyParamRow;
}

export type CompanyParamModalMode = 'create' | 'edit' | 'delete' | null;
