/** Usuarios. Solo `admin` del sistema; el rol `cliente` no puede listarlos. */
import { get, patch, post, remove, type ApiCallOptions } from '../config';
import type {
  CreateUserPayload,
  UpdateUserPayload,
  User,
  UserListQuery,
} from '../types';

export function listUsers(
  query?: UserListQuery,
  options?: ApiCallOptions,
): Promise<User[]> {
  return get<User[]>('/users', { query, company: 'none', ...options });
}

export function getUser(id: string, options?: ApiCallOptions): Promise<User> {
  return get<User>(`/users/${id}`, { company: 'none', ...options });
}

export function createUser(
  payload: CreateUserPayload,
  options?: ApiCallOptions,
): Promise<User> {
  return post<User>('/users', payload, { company: 'none', ...options });
}

export function updateUser(
  id: string,
  payload: UpdateUserPayload,
  options?: ApiCallOptions,
): Promise<User> {
  return patch<User>(`/users/${id}`, payload, { company: 'none', ...options });
}

export function deleteUser(id: string, options?: ApiCallOptions): Promise<void> {
  return remove<void>(`/users/${id}`, { company: 'none', ...options });
}
