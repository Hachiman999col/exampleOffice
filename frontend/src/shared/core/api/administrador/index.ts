/**
 * Superficie de API del rol `Administrador` de empresa.
 * Llamadas generales que necesita el rol + módulos propios.
 */
export {
  deleteFile,
  downloadFile,
  generatePdf,
  getAnalysis,
  getAnalysisByInvitation,
  getForm,
  getInvitation,
  getMe,
  getMenuItem,
  getNavigation,
  getParams,
  listAnalysis,
  listFiles,
  listForms,
  listInvitations,
  listMenu,
  listMenuPermissions,
  uploadFile,
} from '../general';
export * from './company-params';
export * from './forms';
export * from './legal-info';
