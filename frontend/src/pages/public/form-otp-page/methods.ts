import { ApiError } from '../../../shared/core/api/config';
import { FORM_OTP_LENGTH, FORM_OTP_MESSAGES } from './constants';
import type { FormOtpCheck } from './types';

export function validateFormOtpCode(code: string): FormOtpCheck {
  if (!new RegExp(`^\\d{${FORM_OTP_LENGTH}}$`).test(code)) {
    return { ok: false, error: FORM_OTP_MESSAGES.invalidCode };
  }
  return { ok: true };
}

export function formOtpError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 404) return FORM_OTP_MESSAGES.notFound;
    if (error.status === 429) return FORM_OTP_MESSAGES.tooManyAttempts;
    if (error.status === 401) return error.message || FORM_OTP_MESSAGES.wrongCode;
    if (error.status === 403) return error.message || FORM_OTP_MESSAGES.forbidden;
    return error.message || FORM_OTP_MESSAGES.generic;
  }
  if (error instanceof Error && error.message) return error.message;
  return FORM_OTP_MESSAGES.generic;
}
