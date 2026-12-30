import type { ApiFieldError, QueryValue } from './types';

/**
 * Configuración base de las llamadas a la API.
 *
 * - Resuelve la URL base (`VITE_API_URL`, por defecto `/api` con proxy de Vite).
 * - Busca y valida tokens:
 *   - sesión: `Authorization: Bearer <token>` + `x-company-id` de la empresa activa.
 *   - llenado público: token separado por invitación (sessionStorage), sin empresa.
 * - Normaliza los errores del backend a `ApiError`.
 * - Exporta los métodos `get`, `post`, `put`, `patch`, `delete` (también `del`/`remove`).
 */

const BASE_URL = (import.meta.env?.VITE_API_URL ?? '/api').replace(/\/+$/, '');

export const TOKEN_STORAGE_KEY = 'eo_auth_token';
export const COMPANY_STORAGE_KEY = 'eo_active_company';
export const FILL_TOKEN_PREFIX = 'eo_fill_token_';

/* ------------------------------ Almacenamiento --------------------------- */

function localStore(): Storage | undefined {
  try {
    return typeof window !== 'undefined' ? window.localStorage : undefined;
  } catch {
    return undefined;
  }
}

function sessionStore(): Storage | undefined {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : undefined;
  } catch {
    return undefined;
  }
}

function readKey(storage: Storage | undefined, key: string): string | null {
  try {
    return storage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function writeKey(storage: Storage | undefined, key: string, value: string | null): void {
  try {
    if (value === null) storage?.removeItem(key);
    else storage?.setItem(key, value);
  } catch {
    // Sin almacenamiento disponible: la sesión queda solo en memoria del llamador.
  }
}

export function getSessionToken(): string | null {
  return readKey(localStore(), TOKEN_STORAGE_KEY);
}

export function setSessionToken(token: string | null): void {
  writeKey(localStore(), TOKEN_STORAGE_KEY, token);
}

export function getActiveCompanyId(): string | null {
  return readKey(localStore(), COMPANY_STORAGE_KEY);
}

export function setActiveCompanyId(companyId: string | null): void {
  writeKey(localStore(), COMPANY_STORAGE_KEY, companyId);
}

/** El token de llenado público no se mezcla con el token de sesión. */
export function getFillToken(invitationId: string): string | null {
  return readKey(sessionStore(), `${FILL_TOKEN_PREFIX}${invitationId}`);
}

export function setFillToken(invitationId: string, token: string | null): void {
  writeKey(sessionStore(), `${FILL_TOKEN_PREFIX}${invitationId}`, token);
}

export function clearFillToken(invitationId: string): void {
  setFillToken(invitationId, null);
}

export function clearSession(): void {
  setSessionToken(null);
  setActiveCompanyId(null);
}

/* --------------------------------- Errores ------------------------------- */

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly errors: ApiFieldError[];

  constructor(
    message: string,
    status = 0,
    options: { code?: string; errors?: ApiFieldError[] } = {},
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = options.code;
    this.errors = options.errors ?? [];
  }
}

function normalizeFieldError(raw: unknown): ApiFieldError | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  const message = typeof item.message === 'string' ? item.message : 'Dato no válido.';
  let input: string | undefined;
  if (typeof item.input === 'string' && item.input) {
    input = item.input;
  } else if (typeof item.instancePath === 'string' && item.instancePath) {
    input = item.instancePath.replace(/^\//, '');
  }
  const inputId = typeof item.inputId === 'string' ? item.inputId : undefined;
  return { input, inputId, message };
}

async function readError(response: Response): Promise<ApiError> {
  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }

  if (body && typeof body === 'object') {
    const data = body as {
      statusCode?: number;
      error?: string;
      message?: string;
      errors?: unknown[];
    };
    const errors = Array.isArray(data.errors)
      ? data.errors.map(normalizeFieldError).filter((item): item is ApiFieldError => item !== null)
      : [];
    return new ApiError(
      data.message || data.error || `Error ${response.status}`,
      data.statusCode ?? response.status,
      { code: data.error, errors },
    );
  }

  return new ApiError(response.statusText || `Error ${response.status}`, response.status);
}

/* ------------------------------- Opciones -------------------------------- */

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
export type ApiAuthMode = 'session' | 'fill' | 'none';
export type ApiCompanyMode = 'auto' | 'required' | 'none';
export type ApiResponseType = 'json' | 'blob' | 'text';

export interface ApiRequestOptions {
  /** Cómo se obtiene el token. Por defecto: `session`. */
  auth?: ApiAuthMode;
  /** Token explícito; si se omite, se busca en el almacenamiento. */
  token?: string | null;
  /** Invitación a la que pertenece el token de llenado. */
  invitationId?: string;
  /** `auto` envía la empresa activa si existe; `required` exige una; `none` no la envía. */
  company?: ApiCompanyMode;
  /** Empresa explícita. Si se omite, se usa la empresa activa. */
  companyId?: string | null;
  query?: Record<string, QueryValue>;
  headers?: Record<string, string>;
  responseType?: ApiResponseType;
  signal?: AbortSignal;
}

/** Opciones que cada llamada de dominio puede aceptar para sobrescribir contexto. */
export type ApiCallOptions = Pick<
  ApiRequestOptions,
  'token' | 'companyId' | 'headers' | 'signal'
>;

function hasHeader(headers: Record<string, string>, name: string): boolean {
  const lower = name.toLowerCase();
  return Object.keys(headers).some((key) => key.toLowerCase() === lower);
}

function buildQueryString(query?: Record<string, QueryValue>): string {
  if (!query) return '';
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue;
    params.set(key, String(value));
  }
  const text = params.toString();
  return text ? `?${text}` : '';
}

function resolveAuth(options: ApiRequestOptions): {
  token: string | null;
  companyId: string | null;
} {
  const mode = options.auth ?? 'session';

  if (mode === 'none') {
    return { token: null, companyId: null };
  }

  if (mode === 'fill') {
    const token =
      options.token !== undefined
        ? options.token
        : options.invitationId
          ? getFillToken(options.invitationId)
          : null;
    if (!token) throw new ApiError('Token de llenado ausente.', 401);
    return { token, companyId: null };
  }

  const token = options.token !== undefined ? options.token : getSessionToken();
  if (!token) throw new ApiError('No hay una sesión activa.', 401);

  const companyMode = options.company ?? 'auto';
  let companyId =
    options.companyId !== undefined ? options.companyId : getActiveCompanyId();

  if (companyMode === 'none') companyId = null;

  if (companyMode === 'required' && !companyId) {
    throw new ApiError('Falta el encabezado x-company-id.', 400);
  }

  return { token, companyId };
}

/* ------------------------------- Petición -------------------------------- */

export async function request<T>(
  method: HttpMethod,
  path: string,
  body?: unknown,
  options: ApiRequestOptions = {},
): Promise<T> {
  const { token, companyId } = resolveAuth(options);
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${BASE_URL}${cleanPath}${buildQueryString(options.query)}`;
  const responseType = options.responseType ?? 'json';

  const headers: Record<string, string> = {
    Accept: responseType === 'blob' ? '*/*' : 'application/json',
    ...(options.headers ?? {}),
  };

  if (token) headers.Authorization = `Bearer ${token}`;
  if (companyId) headers['x-company-id'] = companyId;

  let payload: BodyInit | undefined;
  if (body instanceof FormData) {
    payload = body;
  } else if (body !== undefined) {
    payload = JSON.stringify(body);
    if (!hasHeader(headers, 'Content-Type')) {
      headers['Content-Type'] = 'application/json';
    }
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: payload,
      signal: options.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiError('No se pudo conectar con el servidor.', 0);
  }

  if (!response.ok) {
    throw await readError(response);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  if (responseType === 'blob') {
    return (await response.blob()) as T;
  }

  if (responseType === 'text') {
    return (await response.text()) as T;
  }

  const text = await response.text();
  if (!text) return undefined as T;

  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError('La respuesta del servidor no es válida.', response.status);
  }
}

/* ------------------------------ Métodos HTTP ----------------------------- */

export function get<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  return request<T>('GET', path, undefined, options);
}

export function post<T>(
  path: string,
  body?: unknown,
  options: ApiRequestOptions = {},
): Promise<T> {
  return request<T>('POST', path, body, options);
}

export function put<T>(
  path: string,
  body?: unknown,
  options: ApiRequestOptions = {},
): Promise<T> {
  return request<T>('PUT', path, body, options);
}

export function patch<T>(
  path: string,
  body?: unknown,
  options: ApiRequestOptions = {},
): Promise<T> {
  return request<T>('PATCH', path, body, options);
}

export function remove<T = void>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  return request<T>('DELETE', path, undefined, options);
}

export const del = remove;
export { remove as delete };
