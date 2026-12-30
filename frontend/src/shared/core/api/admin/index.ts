/**
 * Superficie de API del rol `admin` del sistema.
 * Llamadas generales que necesita el admin + módulos propios del rol.
 */
export {
  getHealth,
  getMe,
  getMenuItem,
  getNavigation,
  getParams,
  listMenu,
  listMenuPermissions,
  login,
} from '../general';
export * from './companies';
export * from './logs';
export * from './menu';
export * from './users';
