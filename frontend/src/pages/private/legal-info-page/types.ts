import type { LegalInfo } from '../../../shared/core/api/types';

export type LegalInfoRow = LegalInfo;

export type LegalAction = 'edit' | 'download' | 'delete';

export interface LegalActionDetail {
  action: LegalAction;
  row: LegalInfoRow;
}

export type LegalModalMode = 'create' | 'edit' | 'delete' | null;
