export type RecoverEmailValidation =
  | { ok: true; email: string }
  | { ok: false; error: string };
