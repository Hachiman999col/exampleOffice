import type { FieldDef } from '../../../components/forms/form.types';
import type { TableColumn, TableFilterField } from '../../../components/table/types';
import { formatDateTime } from '../../../shared/methods/format-date';
import { renderActiveBadge, renderCompanyActions } from './methods';
import type { CompanyRow } from './types';

export const COMPANY_PAGE_SIZE = 10;
export const COMPANIES_LIMIT = 500;

export const COMPANY_MESSAGES = {
  loadError: 'No se pudieron cargar las empresas.',
  saveError: 'No se pudo guardar la empresa.',
} as const;

export const COMPANY_COLUMNS: TableColumn<CompanyRow>[] = [
  {
    key: 'name',
    label: 'Empresa',
    sticky: true,
    direccionSticky: 'left',
    stylecell: 'font-bold whitespace-nowrap',
  },
  {
    key: 'slug',
    label: 'Identificador',
    stylecell: 'whitespace-nowrap text-muted',
  },
  {
    key: 'dbName',
    label: 'Base de datos',
    stylecell: 'whitespace-nowrap text-muted',
  },
  {
    key: 'active',
    label: 'Estado',
    stylecell: 'whitespace-nowrap',
    cell: (value) => renderActiveBadge(Boolean(value)),
  },
  {
    key: 'dateCreated',
    label: 'Creada',
    stylecell: 'whitespace-nowrap',
    cell: (value) => formatDateTime(String(value ?? '')),
  },
  {
    key: 'lastUpdate',
    label: 'Última actualización',
    stylecell: 'whitespace-nowrap text-muted',
    cell: (value) => formatDateTime(String(value ?? '')),
  },
  {
    key: 'actions',
    label: 'Acciones',
    sticky: true,
    direccionSticky: 'right',
    stylecell: 'text-right',
    cell: (_value, row) => renderCompanyActions(row),
  },
];

export const COMPANY_FILTERS: TableFilterField[] = [
  {
    type: 'text',
    name: 'name',
    label: 'Buscar por nombre',
    placeholder: 'Nombre de la empresa',
  },
  {
    type: 'select',
    name: 'active',
    label: 'Estado',
    placeholder: 'Todos los estados',
    options: [
      { value: 'true', label: 'Activas' },
      { value: 'false', label: 'Inactivas' },
    ],
  },
];

export const COMPANY_CREATE_FIELDS: FieldDef[] = [
  {
    type: 'text',
    name: 'name',
    label: 'Nombre',
    placeholder: 'Mi empresa S.A.S.',
  },
  {
    type: 'text',
    name: 'slug',
    label: 'Identificador',
    hint: 'Opcional. Si lo dejas vacío se genera desde el nombre.',
    placeholder: 'mi_empresa',
  },
  {
    type: 'text',
    name: 'legalName',
    label: 'Razón social',
    placeholder: 'Mi empresa S.A.S.',
  },
  {
    type: 'text',
    name: 'nit',
    label: 'NIT',
    placeholder: '900123456-7',
  },
];

export const COMPANY_EDIT_FIELDS: FieldDef[] = [
  {
    type: 'text',
    name: 'name',
    label: 'Nombre',
    placeholder: 'Mi empresa S.A.S.',
  },
  {
    type: 'text',
    name: 'legalName',
    label: 'Razón social',
    placeholder: 'Mi empresa S.A.S.',
  },
  {
    type: 'text',
    name: 'nit',
    label: 'NIT',
    placeholder: '900123456-7',
  },
  {
    type: 'checkbox',
    name: 'active',
    label: 'Empresa activa',
  },
];
