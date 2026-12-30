/**
 * Superficie de API del rol `proveedor`.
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
  getNavigation,
  getParams,
  listAnalysis,
  listFiles,
  listForms,
  listInvitations,
  uploadFile,
} from '../general';
export * from './analysis';
export * from './invitations';
