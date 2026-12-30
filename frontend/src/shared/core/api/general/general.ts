/**
 * Llamadas a la API independientes del rol o compartidas por varios roles.
 * Las páginas pueden importarlas desde aquí o desde el índice de su rol.
 */
import {
  get,
  patch,
  post,
  remove,
  setFillToken,
  type ApiCallOptions,
} from '../config';
import type {
  Analysis,
  AnalysisListQuery,
  AuthUser,
  EffectiveParam,
  FileListQuery,
  FileRecord,
  FormSummary,
  FormTree,
  GeneratePdfPayload,
  HealthResponse,
  InvitationDetail,
  InvitationListItem,
  InvitationListQuery,
  LoginPayload,
  LoginResponse,
  MenuItem,
  MenuListQuery,
  MenuPermission,
  MenuPermissionListQuery,
  ParamsQuery,
  PublicFormSession,
  RequestOtpResponse,
  UpdateAnswersPayload,
  UpdateAnswersResponse,
  VerifyOtpResponse,
} from '../types';

/* --------------------------------- Sesión -------------------------------- */

export function login(payload: LoginPayload): Promise<LoginResponse> {
  return post<LoginResponse>('/auth/login', payload, { auth: 'none' });
}

export function getMe(options?: ApiCallOptions): Promise<AuthUser> {
  return get<AuthUser>('/auth/me', { company: 'none', ...options });
}

/* --------------------------------- Salud --------------------------------- */

export function getHealth(): Promise<HealthResponse> {
  return get<HealthResponse>('/health', { auth: 'none' });
}

/* ------------------------------- Navegación ------------------------------ */

export function getNavigation(options?: ApiCallOptions): Promise<MenuItem[]> {
  return get<MenuItem[]>('/navigation', { company: 'none', ...options });
}

/* -------------------------------- Archivos ------------------------------- */

export function listFiles(
  query?: FileListQuery,
  options?: ApiCallOptions,
): Promise<FileRecord[]> {
  return get<FileRecord[]>('/files', { query, company: 'required', ...options });
}

export function uploadFile(file: File, options?: ApiCallOptions): Promise<FileRecord> {
  const form = new FormData();
  form.append('file', file);
  return post<FileRecord>('/files', form, { company: 'required', ...options });
}

export function downloadFile(id: string, options?: ApiCallOptions): Promise<Blob> {
  return get<Blob>(`/files/${id}/download`, {
    company: 'required',
    responseType: 'blob',
    ...options,
  });
}

export function deleteFile(id: string, options?: ApiCallOptions): Promise<void> {
  return remove<void>(`/files/${id}`, { company: 'required', ...options });
}

export function generatePdf(
  payload: GeneratePdfPayload,
  options?: ApiCallOptions,
): Promise<FileRecord> {
  return post<FileRecord>('/pdf/generate', payload, { company: 'required', ...options });
}

/* ------------------------------- Parámetros ------------------------------ */

export function getParams(
  query?: ParamsQuery,
  options?: ApiCallOptions,
): Promise<EffectiveParam[]> {
  return get<EffectiveParam[]>('/params', { query, company: 'required', ...options });
}

/* ------------------------------- Formularios ----------------------------- */

/** Disponible para `Administrador` y `proveedor`. */
export function listForms(options?: ApiCallOptions): Promise<FormSummary[]> {
  return get<FormSummary[]>('/forms', { company: 'required', ...options });
}

/** Disponible para `Administrador` y `proveedor`. */
export function getForm(id: string, options?: ApiCallOptions): Promise<FormTree> {
  return get<FormTree>(`/forms/${id}`, { company: 'required', ...options });
}

/* ------------------------------ Invitaciones ----------------------------- */

/**
 * El backend limita la lista según el rol: el `cliente` solo recibe sus
 * invitaciones, aunque no envíe `userId`.
 */
export function listInvitations(
  query?: InvitationListQuery,
  options?: ApiCallOptions,
): Promise<InvitationListItem[]> {
  return get<InvitationListItem[]>('/invitations', {
    query,
    company: 'required',
    ...options,
  });
}

/** Para `cliente`, el backend responde 403 si la invitación no es suya. */
export function getInvitation(
  id: string,
  options?: ApiCallOptions,
): Promise<InvitationDetail> {
  return get<InvitationDetail>(`/invitations/${id}`, {
    company: 'required',
    ...options,
  });
}

/* -------------------------------- Análisis ------------------------------- */

/** Disponible para `Administrador` y `proveedor`. */
export function listAnalysis(
  query?: AnalysisListQuery,
  options?: ApiCallOptions,
): Promise<Analysis[]> {
  return get<Analysis[]>('/analysis', { query, company: 'required', ...options });
}

/** Disponible para `Administrador` y `proveedor`. */
export function getAnalysis(id: string, options?: ApiCallOptions): Promise<Analysis> {
  return get<Analysis>(`/analysis/${id}`, { company: 'required', ...options });
}

/** Disponible para `Administrador` y `proveedor`. */
export function getAnalysisByInvitation(
  invitationId: string,
  options?: ApiCallOptions,
): Promise<Analysis> {
  return get<Analysis>(`/analysis/invitation/${invitationId}`, {
    company: 'required',
    ...options,
  });
}

/* ---------------------------- Menú y permisos ---------------------------- */

/** Lectura para `admin` y `Administrador`. */
export function listMenu(
  query?: MenuListQuery,
  options?: ApiCallOptions,
): Promise<MenuItem[]> {
  return get<MenuItem[]>('/menu', { query, company: 'none', ...options });
}

/** Lectura para `admin` y `Administrador`. */
export function getMenuItem(id: string, options?: ApiCallOptions): Promise<MenuItem> {
  return get<MenuItem>(`/menu/${id}`, { company: 'none', ...options });
}

/** Lectura para `admin` y `Administrador`. */
export function listMenuPermissions(
  query?: MenuPermissionListQuery,
  options?: ApiCallOptions,
): Promise<MenuPermission[]> {
  return get<MenuPermission[]>('/menu-permissions', {
    query,
    company: 'none',
    ...options,
  });
}

/* --------------------------- Formulario público -------------------------- */

/**
 * Solicita un OTP para la invitación del enlace. Es una de las dos únicas
 * llamadas públicas del formulario; no requiere token.
 */
export function requestFormOtp(invitationId: string): Promise<RequestOtpResponse> {
  return post<RequestOtpResponse>(`/public/form/${invitationId}/otp`, undefined, {
    auth: 'none',
  });
}

/**
 * Valida el OTP. El backend exige el UUID del enlace y el código, y devuelve un
 * token de llenado (`formFill`) que queda guardado en sessionStorage.
 */
export async function verifyFormOtp(
  invitationId: string,
  otp: string,
): Promise<VerifyOtpResponse> {
  const response = await post<VerifyOtpResponse>(
    `/public/form/${invitationId}/verify-otp`,
    { otp },
    { auth: 'none' },
  );
  setFillToken(invitationId, response.token);
  return response;
}

/** Requiere el token de llenado de la invitación (enlace + OTP ya validados). */
export function getFormSession(
  invitationId: string,
  options?: ApiCallOptions,
): Promise<PublicFormSession> {
  return get<PublicFormSession>('/public/form/session', {
    auth: 'fill',
    invitationId,
    ...options,
  });
}

/** Requiere el token de llenado y que el UUID coincida con el de la invitación. */
export function updateFormAnswers(
  invitationId: string,
  payload: UpdateAnswersPayload,
  options?: ApiCallOptions,
): Promise<UpdateAnswersResponse> {
  return patch<UpdateAnswersResponse>(
    `/public/form/${invitationId}/answers`,
    payload,
    { auth: 'fill', invitationId, ...options },
  );
}

/** Requiere el token de llenado. Devuelve el archivo guardado (su `id` es el valor). */
export function uploadPublicFormFile(
  invitationId: string,
  file: File,
  options?: ApiCallOptions,
): Promise<FileRecord> {
  const form = new FormData();
  form.append('file', file);
  return post<FileRecord>('/public/form/files', form, {
    auth: 'fill',
    invitationId,
    ...options,
  });
}
