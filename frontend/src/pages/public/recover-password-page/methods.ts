import type { FormValues } from '../../../components/forms/form.types';
import { isEmail } from '../../../shared/validations/email';
import type { RecoverEmailValidation } from './types';

export function validateRecoverEmail(values: FormValues): RecoverEmailValidation {
  const email = String(values.email ?? '').trim();

  if (!email) {
    return { ok: false, error: 'Escribe tu correo.' };
  }

  if (!isEmail(email)) {
    return { ok: false, error: 'Escribe un correo válido.' };
  }

  return { ok: true, email };
}
