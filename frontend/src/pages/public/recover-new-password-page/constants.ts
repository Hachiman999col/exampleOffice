import type { FieldDef } from '../../../components/forms/form.types';

export const NEW_PASSWORD_SUBMIT_LABEL = 'Guardar contraseña';

export const NEW_PASSWORD_FIELDS: FieldDef[] = [
  { type: 'title', text: 'Nueva contraseña', level: 2 },
  {
    type: 'password',
    name: 'newPassword',
    label: 'Nueva contraseña',
    placeholder: '••••••••',
    autocomplete: 'new-password',
  },
  {
    type: 'password',
    name: 'confirmPassword',
    label: 'Repite la contraseña',
    placeholder: '••••••••',
    autocomplete: 'new-password',
  },
];

export const NEW_PASSWORD_MESSAGES = {
  invalidLink: 'Enlace no válido',
  invalidLinkDetail: 'El enlace de recuperación no es válido.',
  empty: 'Escribe una contraseña.',
  weak: 'La contraseña es muy débil. Usa mayúsculas, números o símbolos.',
  mismatch: 'Las contraseñas no coinciden.',
} as const;
