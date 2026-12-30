/**
 * Configuración de formularios (formularios, secciones e inputs).
 * Solo `Administrador`. La lectura del árbol para llenar o revisar vive en
 * `general/general.ts` (`listForms`, `getForm`).
 */
import { get, patch, post, remove, type ApiCallOptions } from '../config';
import type {
  CreateFormInputPayload,
  CreateFormPayload,
  CreateFormSectionPayload,
  FormInput,
  FormInputListQuery,
  FormSection,
  FormSectionListQuery,
  FormSummary,
  UpdateFormInputPayload,
  UpdateFormPayload,
  UpdateFormSectionPayload,
} from '../types';

/* ------------------------------ Formularios ------------------------------ */

export function listFormParams(options?: ApiCallOptions): Promise<FormSummary[]> {
  return get<FormSummary[]>('/form-params', { company: 'required', ...options });
}

export function getFormParam(id: string, options?: ApiCallOptions): Promise<FormSummary> {
  return get<FormSummary>(`/form-params/${id}`, { company: 'required', ...options });
}

export function createFormParam(
  payload: CreateFormPayload,
  options?: ApiCallOptions,
): Promise<FormSummary> {
  return post<FormSummary>('/form-params', payload, { company: 'required', ...options });
}

export function updateFormParam(
  id: string,
  payload: UpdateFormPayload,
  options?: ApiCallOptions,
): Promise<FormSummary> {
  return patch<FormSummary>(`/form-params/${id}`, payload, {
    company: 'required',
    ...options,
  });
}

export function deleteFormParam(id: string, options?: ApiCallOptions): Promise<void> {
  return remove<void>(`/form-params/${id}`, { company: 'required', ...options });
}

/* -------------------------------- Secciones ------------------------------ */

export function listFormSections(
  query?: FormSectionListQuery,
  options?: ApiCallOptions,
): Promise<FormSection[]> {
  return get<FormSection[]>('/form-sections', {
    query,
    company: 'required',
    ...options,
  });
}

export function getFormSection(
  id: string,
  options?: ApiCallOptions,
): Promise<FormSection> {
  return get<FormSection>(`/form-sections/${id}`, { company: 'required', ...options });
}

export function createFormSection(
  payload: CreateFormSectionPayload,
  options?: ApiCallOptions,
): Promise<FormSection> {
  return post<FormSection>('/form-sections', payload, {
    company: 'required',
    ...options,
  });
}

export function updateFormSection(
  id: string,
  payload: UpdateFormSectionPayload,
  options?: ApiCallOptions,
): Promise<FormSection> {
  return patch<FormSection>(`/form-sections/${id}`, payload, {
    company: 'required',
    ...options,
  });
}

export function deleteFormSection(id: string, options?: ApiCallOptions): Promise<void> {
  return remove<void>(`/form-sections/${id}`, { company: 'required', ...options });
}

/* --------------------------------- Inputs -------------------------------- */

export function listFormInputs(
  query?: FormInputListQuery,
  options?: ApiCallOptions,
): Promise<FormInput[]> {
  return get<FormInput[]>('/form-inputs', { query, company: 'required', ...options });
}

export function getFormInput(id: string, options?: ApiCallOptions): Promise<FormInput> {
  return get<FormInput>(`/form-inputs/${id}`, { company: 'required', ...options });
}

export function createFormInput(
  payload: CreateFormInputPayload,
  options?: ApiCallOptions,
): Promise<FormInput> {
  return post<FormInput>('/form-inputs', payload, { company: 'required', ...options });
}

export function updateFormInput(
  id: string,
  payload: UpdateFormInputPayload,
  options?: ApiCallOptions,
): Promise<FormInput> {
  return patch<FormInput>(`/form-inputs/${id}`, payload, {
    company: 'required',
    ...options,
  });
}

export function deleteFormInput(id: string, options?: ApiCallOptions): Promise<void> {
  return remove<void>(`/form-inputs/${id}`, { company: 'required', ...options });
}
