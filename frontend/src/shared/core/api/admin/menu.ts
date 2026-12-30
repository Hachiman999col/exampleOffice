/**
 * Escritura de menú y permisos. Solo `admin`.
 * La lectura (`GET /menu`, `GET /menu-permissions`) se comparte con el rol
 * `Administrador` y vive en `general/general.ts`.
 */
import { patch, post, remove, type ApiCallOptions } from '../config';
import type {
  CreateMenuItemPayload,
  CreateMenuPermissionPayload,
  MenuItem,
  MenuPermission,
  UpdateMenuItemPayload,
  UpdateMenuPermissionPayload,
} from '../types';

export function createMenuItem(
  payload: CreateMenuItemPayload,
  options?: ApiCallOptions,
): Promise<MenuItem> {
  return post<MenuItem>('/menu', payload, { company: 'none', ...options });
}

export function updateMenuItem(
  id: string,
  payload: UpdateMenuItemPayload,
  options?: ApiCallOptions,
): Promise<MenuItem> {
  return patch<MenuItem>(`/menu/${id}`, payload, { company: 'none', ...options });
}

export function deleteMenuItem(id: string, options?: ApiCallOptions): Promise<void> {
  return remove<void>(`/menu/${id}`, { company: 'none', ...options });
}

export function createMenuPermission(
  payload: CreateMenuPermissionPayload,
  options?: ApiCallOptions,
): Promise<MenuPermission> {
  return post<MenuPermission>('/menu-permissions', payload, {
    company: 'none',
    ...options,
  });
}

export function updateMenuPermission(
  id: string,
  payload: UpdateMenuPermissionPayload,
  options?: ApiCallOptions,
): Promise<MenuPermission> {
  return patch<MenuPermission>(`/menu-permissions/${id}`, payload, {
    company: 'none',
    ...options,
  });
}

export function deleteMenuPermission(id: string, options?: ApiCallOptions): Promise<void> {
  return remove<void>(`/menu-permissions/${id}`, { company: 'none', ...options });
}
