/** Información legal. Escritura para `Administrador` (lectura para miembros de la empresa). */
import { get, patch, post, remove, type ApiCallOptions } from '../config';
import type {
  CreateLegalInfoPayload,
  LegalInfo,
  LegalInfoListQuery,
  UpdateLegalInfoPayload,
} from '../types';

export function listLegalInfo(
  query?: LegalInfoListQuery,
  options?: ApiCallOptions,
): Promise<LegalInfo[]> {
  return get<LegalInfo[]>('/legal-info', { query, company: 'required', ...options });
}

export function getLegalInfo(id: string, options?: ApiCallOptions): Promise<LegalInfo> {
  return get<LegalInfo>(`/legal-info/${id}`, { company: 'required', ...options });
}

export function createLegalInfo(
  payload: CreateLegalInfoPayload,
  options?: ApiCallOptions,
): Promise<LegalInfo> {
  return post<LegalInfo>('/legal-info', payload, { company: 'required', ...options });
}

export function updateLegalInfo(
  id: string,
  payload: UpdateLegalInfoPayload,
  options?: ApiCallOptions,
): Promise<LegalInfo> {
  return patch<LegalInfo>(`/legal-info/${id}`, payload, {
    company: 'required',
    ...options,
  });
}

export function deleteLegalInfo(id: string, options?: ApiCallOptions): Promise<void> {
  return remove<void>(`/legal-info/${id}`, { company: 'required', ...options });
}
