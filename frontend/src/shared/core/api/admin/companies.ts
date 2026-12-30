/** Empresas. Solo `admin` del sistema. */
import { get, patch, post, type ApiCallOptions } from '../config';
import type {
  Company,
  CompanyListQuery,
  CreateCompanyPayload,
  UpdateCompanyPayload,
} from '../types';

export function listCompanies(
  query?: CompanyListQuery,
  options?: ApiCallOptions,
): Promise<Company[]> {
  return get<Company[]>('/companies', { query, company: 'none', ...options });
}

export function getCompany(id: string, options?: ApiCallOptions): Promise<Company> {
  return get<Company>(`/companies/${id}`, { company: 'none', ...options });
}

export function createCompany(
  payload: CreateCompanyPayload,
  options?: ApiCallOptions,
): Promise<Company> {
  return post<Company>('/companies', payload, { company: 'none', ...options });
}

export function updateCompany(
  id: string,
  payload: UpdateCompanyPayload,
  options?: ApiCallOptions,
): Promise<Company> {
  return patch<Company>(`/companies/${id}`, payload, { company: 'none', ...options });
}
