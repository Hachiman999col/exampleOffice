export type NewPasswordValidation =
  | { ok: true; password: string }
  | { ok: false; error: string };
