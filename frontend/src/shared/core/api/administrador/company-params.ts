/** Parámetros propios y overrides de la empresa. Solo `Administrador`. */
import { get, patch, post, remove, type ApiCallOptions } from '../config';
import type {
  CompanyParam,
  CompanyParamListQuery,
  CreateCompanyParamPayload,
  UpdateCompanyParamPayload,
} from '../types';

export function listCompanyParams(
  query?: CompanyParamListQuery,
  options?: ApiCallOptions,
): Promise<CompanyParam[]> {
  return get<CompanyParam[]>('/company-params', {
    query,
    company: 'required',
    ...options,
  });
}

export function getCompanyParam(
  id: string,
  options?: ApiCallOptions,
): Promise<CompanyParam> {
  return get<CompanyParam>(`/company-params/${id}`, {
    company: 'required',
    ...options,
  });
}

export function createCompanyParam(
  payload: CreateCompanyParamPayload,
  options?: ApiCallOptions,
): Promise<CompanyParam> {
  return post<CompanyParam>('/company-params', payload, {
    company: 'required',
    ...options,
  });
}

export function updateCompanyParam(
  id: string,
  payload: UpdateCompanyParamPayload,
  options?: ApiCallOptions,
): Promise<CompanyParam> {
  return patch<CompanyParam>(`/company-params/${id}`, payload, {
    company: 'required',
    ...options,
  });
}

export function deleteCompanyParam(id: string, options?: ApiCallOptions): Promise<void> {
  return remove<void>(`/company-params/${id}`, { company: 'required', ...options });
}
