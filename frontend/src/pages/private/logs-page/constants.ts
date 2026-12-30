import type { TableColumn, TableFilterField } from '../../../components/table/types';
import { formatDateTime } from '../../../shared/methods/format-date';
import type { LogRow } from './types';

export const LOG_PAGE_SIZE = 10;
export const LOGS_LIMIT = 500;

export const LOG_MESSAGES = {
  loadError: 'No se pudo cargar la bitácora.',
} as const;

export const LOG_COLUMNS: TableColumn<LogRow>[] = [
  {
    key: 'dateCreated',
    label: 'Fecha',
    sticky: true,
    direccionSticky: 'left',
    stylecell: 'whitespace-nowrap',
    cell: (value) => formatDateTime(String(value ?? '')),
  },
  {
    key: 'companyName',
    label: 'Empresa',
    stylecell: 'whitespace-nowrap text-muted',
  },
  {
    key: 'userLabel',
    label: 'Usuario',
    stylecell: 'whitespace-nowrap text-muted',
  },
  {
    key: 'action',
    label: 'Acción',
    stylecell: 'whitespace-nowrap',
  },
  {
    key: 'entity',
    label: 'Entidad',
    stylecell: 'whitespace-nowrap text-muted',
  },
  {
    key: 'detailText',
    label: 'Detalle',
    stylecell: 'text-muted',
  },
];

export const LOG_FILTERS: TableFilterField[] = [
  {
    type: 'text',
    name: 'action',
    label: 'Acción',
    placeholder: 'company.created',
  },
  {
    type: 'text',
    name: 'entity',
    label: 'Entidad',
    placeholder: 'company',
  },
];
