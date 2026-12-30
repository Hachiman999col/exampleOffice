import type { FormSummary } from '../../../shared/core/api/types';

export type FormRow = FormSummary;
export type FormAction = 'view';

export interface FormActionDetail {
  action: FormAction;
  row: FormRow;
}
