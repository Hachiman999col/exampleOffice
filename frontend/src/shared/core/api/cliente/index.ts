/**
 * Superficie de API del rol `cliente`.
 * El cliente no tiene acceso a usuarios ni a otros módulos: solo a sesión,
 * navegación y sus propias invitaciones.
 */
export { getMe, getNavigation } from '../general';
export * from './invitations';
