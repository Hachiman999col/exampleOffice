import type { FieldDef } from '../../../components/forms/form.types';

export const RECOVER_PASSWORD_SUBMIT_LABEL = 'Enviar código';

export const RECOVER_PASSWORD_FIELDS: FieldDef[] = [
  { type: 'title', text: 'Recuperar contraseña', level: 2 },
  { type: 'email', name: 'email', label: 'Correo', placeholder: 'tu@correo.com' },
];
