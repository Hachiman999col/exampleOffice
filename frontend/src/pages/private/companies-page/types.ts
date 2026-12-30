import type { Company } from '../../../shared/core/api/types';

export type CompanyRow = Company;

export type CompanyAction = 'edit' | 'users';

export interface CompanyActionDetail {
  action: CompanyAction;
  row: CompanyRow;
}

export type CompanyModalMode = 'create' | 'edit' | null;
