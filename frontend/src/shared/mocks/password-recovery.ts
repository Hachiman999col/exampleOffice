/**
 * Mock of the password recovery API.
 * No backend is connected yet: it only simulates the requests in the browser.
 */

/** Demo OTP code that is accepted for any recovery request. */
export const MOCK_OTP_CODE = '123456';

/** Simulates the request of a recovery code. Returns the uuid of the recovery request. */
export function requestRecovery(email: string): { uuid: string } {
  void email;
  return { uuid: crypto.randomUUID() };
}

/** Simulates the OTP check. Any 6-digit code is accepted only if it matches the demo code. */
export function verifyOtp(uuid: string, code: string): boolean {
  void uuid;
  return code === MOCK_OTP_CODE;
}

/** Simulates saving the new password for a recovery request. */
export function resetPassword(uuid: string, password: string): void {
  void uuid;
  void password;
}
