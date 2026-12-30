import type { TableColumn, TableFilterField } from '../../../components/table/types';
import { renderActiveBadge, renderUserActions } from './methods';
import type { UserRow } from './types';

export const USER_PAGE_SIZE = 10;
export const USERS_LIMIT = 500;

export const USER_MESSAGES = {
  loadError: 'No se pudieron cargar los usuarios.',
  saveError: 'No se pudo guardar el usuario.',
  deleteError: 'No se pudo eliminar el usuario.',
} as const;

export const USER_COLUMNS: TableColumn<UserRow>[] = [
  {
    key: 'name',
    label: 'Nombre',
    sticky: true,
    direccionSticky: 'left',
    stylecell: 'font-bold whitespace-nowrap',
  },
  {
    key: 'lastName',
    label: 'Apellido',
    stylecell: 'whitespace-nowrap',
  },
  {
    key: 'email',
    label: 'Correo',
    stylecell: 'whitespace-nowrap text-muted',
  },
  {
    key: 'Rol',
    label: 'Rol',
    stylecell: 'whitespace-nowrap',
  },
  {
    key: 'companyNames',
    label: 'Empresas',
    stylecell: 'whitespace-nowrap text-muted',
  },
  {
    key: 'active',
    label: 'Estado',
    stylecell: 'whitespace-nowrap',
    cell: (value) => renderActiveBadge(Boolean(value)),
  },
  {
    key: 'actions',
    label: 'Acciones',
    sticky: true,
    direccionSticky: 'right',
    stylecell: 'text-right',
    cell: (_value, row) => renderUserActions(row),
  },
];

export const USER_FILTERS: TableFilterField[] = [
  {
    type: 'select',
    name: 'Rol',
    label: 'Rol',
    placeholder: 'Todos los roles',
    options: [
      { value: 'Administrador', label: 'Administrador' },
      { value: 'proveedor', label: 'Proveedor' },
      { value: 'cliente', label: 'Cliente' },
    ],
  },
  {
    type: 'select',
    name: 'active',
    label: 'Estado',
    placeholder: 'Todos los estados',
    options: [
      { value: 'true', label: 'Activos' },
      { value: 'false', label: 'Inactivos' },
    ],
  },
  {
    type: 'text',
    name: 'email',
    label: 'Buscar por correo',
    placeholder: 'correo@empresa.com',
  },
];
