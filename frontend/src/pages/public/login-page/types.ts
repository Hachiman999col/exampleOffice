export interface LoginValues {
  email: string;
  password: string;
}

export type LoginValidation =
  | { ok: true; values: LoginValues }
  | { ok: false; error: string };
