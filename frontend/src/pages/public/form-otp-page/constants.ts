export const FORM_OTP_LENGTH = 6;

export const FORM_OTP_MESSAGES = {
  invalidLink: 'Enlace no válido',
  invalidLinkDetail: 'El enlace del formulario no es válido.',
  invalidCode: 'El código debe tener 6 dígitos.',
  wrongCode: 'Código incorrecto. Revísalo e inténtalo de nuevo.',
  notFound: 'El enlace no es válido o la invitación no existe.',
  forbidden: 'No puedes acceder a este formulario.',
  tooManyAttempts: 'Demasiados intentos. Solicita un código nuevo más tarde.',
  generic: 'No se pudo validar el código. Inténtalo de nuevo.',
} as const;
