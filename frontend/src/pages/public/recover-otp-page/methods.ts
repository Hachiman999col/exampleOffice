import { verifyOtp } from '../../../shared/mocks/password-recovery';
import { RECOVER_OTP_LENGTH, RECOVER_OTP_MESSAGES } from './constants';
import type { RecoverOtpCheck } from './types';

export function validateRecoverOtp(uuid: string, code: string): RecoverOtpCheck {
  if (!new RegExp(`^\\d{${RECOVER_OTP_LENGTH}}$`).test(code)) {
    return { ok: false, error: RECOVER_OTP_MESSAGES.invalidCode };
  }

  if (!verifyOtp(uuid, code)) {
    return { ok: false, error: RECOVER_OTP_MESSAGES.wrongCode };
  }

  return { ok: true };
}
