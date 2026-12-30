import type { Company, User } from '../../../shared/core/api/types';

export type UserRow = User & {
  companyNames: string;
};

export type UserAction = 'edit' | 'delete';

export interface UserActionDetail {
  action: UserAction;
  row: UserRow;
}

export type UserModalMode = 'create' | 'edit' | 'delete' | null;

export interface DocumentTypeOption {
  value: string;
  label: string;
}

export type CompanyOption = Pick<Company, 'id' | 'name'> & { active?: boolean };
