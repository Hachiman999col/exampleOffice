import type { FieldDef } from '../../../components/forms/form.types';

export const LOGIN_SUBMIT_LABEL = 'Entrar';

export const LOGIN_FIELDS: FieldDef[] = [
  { type: 'title', text: 'Iniciar sesión', level: 2 },
  { type: 'email', name: 'email', label: 'Correo', placeholder: 'tu@correo.com' },
  { type: 'password', name: 'password', label: 'Contraseña', placeholder: '••••••••' },
];
