import type { FormValues } from '../../../components/forms/form.types';
import { isEmail } from '../../../shared/validations/email';
import type { LoginValidation } from './types';

export function validateLogin(values: FormValues): LoginValidation {
  const email = String(values.email ?? '').trim();
  const password = String(values.password ?? '');

  if (!email || !password) {
    return { ok: false, error: 'Escribe tu correo y tu contraseña.' };
  }

  if (!isEmail(email)) {
    return { ok: false, error: 'Escribe un correo válido.' };
  }

  return { ok: true, values: { email, password } };
}
