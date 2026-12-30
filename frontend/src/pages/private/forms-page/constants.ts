import type { TableColumn, TableFilterField } from '../../../components/table/types';
import { formatDateTime } from '../../../shared/methods/format-date';
import { renderFormActions, renderFormStatus } from './methods';
import type { FormRow } from './types';

export const FORM_PAGE_SIZE = 10;

export const FORM_MESSAGES = {
  loadError: 'No se pudieron cargar los formularios.',
  treeError: 'No se pudo cargar el formulario.',
} as const;

export const FORM_COLUMNS: TableColumn<FormRow>[] = [
  {
    key: 'name',
    label: 'Nombre',
    sticky: true,
    direccionSticky: 'left',
    stylecell: 'font-bold whitespace-nowrap',
  },
  { key: 'logName', label: 'Identificador', stylecell: 'whitespace-nowrap text-muted' },
  { key: 'status', label: 'Estado', stylecell: 'whitespace-nowrap' },
  {
    key: 'active',
    label: 'Activo',
    stylecell: 'whitespace-nowrap',
    cell: (value) => renderFormStatus(Boolean(value)),
  },
  {
    key: 'expirationDate',
    label: 'Expira',
    stylecell: 'whitespace-nowrap text-muted',
    cell: (value) => (value ? formatDateTime(String(value)) : '—'),
  },
  {
    key: 'dateCreated',
    label: 'Creado',
    stylecell: 'whitespace-nowrap text-muted',
    cell: (value) => formatDateTime(String(value ?? '')),
  },
  {
    key: 'actions',
    label: 'Acciones',
    sticky: true,
    direccionSticky: 'right',
    stylecell: 'text-right',
    cell: (_value, row) => renderFormActions(row),
  },
];

export const FORM_FILTERS: TableFilterField[] = [
  { type: 'text', name: 'name', label: 'Nombre', placeholder: 'Nombre del formulario' },
  {
    type: 'select',
    name: 'active',
    label: 'Activo',
    placeholder: 'Todos',
    options: [
      { value: 'true', label: 'Activos' },
      { value: 'false', label: 'Inactivos' },
    ],
  },
];
