import type { FormValues } from '../../../components/forms/form.types';
import { passwordStrength } from '../../../shared/validations/password';
import { NEW_PASSWORD_MESSAGES } from './constants';
import type { NewPasswordValidation } from './types';

export function validateNewPassword(values: FormValues): NewPasswordValidation {
  const newPassword = String(values.newPassword ?? '');
  const confirmPassword = String(values.confirmPassword ?? '');

  if (!newPassword) {
    return { ok: false, error: NEW_PASSWORD_MESSAGES.empty };
  }

  if (passwordStrength(newPassword).score < 2) {
    return { ok: false, error: NEW_PASSWORD_MESSAGES.weak };
  }

  if (newPassword !== confirmPassword) {
    return { ok: false, error: NEW_PASSWORD_MESSAGES.mismatch };
  }

  return { ok: true, password: newPassword };
}
