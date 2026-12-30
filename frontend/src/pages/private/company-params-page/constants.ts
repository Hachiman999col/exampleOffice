import type { FieldDef } from '../../../components/forms/form.types';
import type { TableColumn, TableFilterField } from '../../../components/table/types';
import { renderActiveBadge, renderParamActions } from './methods';
import type { CompanyParamRow, EffectiveParamRow } from './types';

export const PARAM_PAGE_SIZE = 10;

export const COMPANY_PARAM_MESSAGES = {
  loadError: 'No se pudieron cargar los parámetros.',
  saveError: 'No se pudo guardar el parámetro.',
  deleteError: 'No se pudo eliminar el parámetro.',
} as const;

export const COMPANY_PARAM_COLUMNS: TableColumn<CompanyParamRow>[] = [
  {
    key: 'type',
    label: 'Tipo',
    sticky: true,
    direccionSticky: 'left',
    stylecell: 'whitespace-nowrap font-bold',
  },
  { key: 'name', label: 'Nombre', stylecell: 'whitespace-nowrap' },
  { key: 'label', label: 'Etiqueta', stylecell: 'whitespace-nowrap text-muted' },
  { key: 'value', label: 'Valor', stylecell: 'whitespace-nowrap' },
  { key: 'code', label: 'Código', stylecell: 'whitespace-nowrap text-muted' },
  { key: 'parentCode', label: 'Padre', stylecell: 'whitespace-nowrap text-muted' },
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
    cell: (_value, row) => renderParamActions(row),
  },
];

export const COMPANY_PARAM_FILTERS: TableFilterField[] = [
  { type: 'text', name: 'type', label: 'Tipo', placeholder: 'department' },
  { type: 'text', name: 'name', label: 'Nombre', placeholder: 'Nombre del parámetro' },
];

export const EFFECTIVE_PARAM_COLUMNS: TableColumn<EffectiveParamRow>[] = [
  {
    key: 'type',
    label: 'Tipo',
    sticky: true,
    direccionSticky: 'left',
    stylecell: 'whitespace-nowrap font-bold',
  },
  { key: 'name', label: 'Nombre', stylecell: 'whitespace-nowrap' },
  { key: 'label', label: 'Etiqueta', stylecell: 'whitespace-nowrap text-muted' },
  { key: 'value', label: 'Valor', stylecell: 'whitespace-nowrap' },
  { key: 'code', label: 'Código', stylecell: 'whitespace-nowrap text-muted' },
  { key: 'parentCode', label: 'Padre', stylecell: 'whitespace-nowrap text-muted' },
  { key: 'sourceLabel', label: 'Origen', stylecell: 'whitespace-nowrap' },
];

export const EFFECTIVE_PARAM_FILTERS: TableFilterField[] = [
  { type: 'text', name: 'type', label: 'Tipo', placeholder: 'documentType' },
  { type: 'text', name: 'name', label: 'Nombre', placeholder: 'Nombre del parámetro' },
];

export const COMPANY_PARAM_FIELDS: FieldDef[] = [
  { type: 'text', name: 'type', label: 'Tipo', placeholder: 'department' },
  { type: 'text', name: 'name', label: 'Nombre', placeholder: 'Nombre visible' },
  { type: 'text', name: 'label', label: 'Etiqueta', placeholder: 'Etiqueta visible' },
  { type: 'text', name: 'value', label: 'Valor', placeholder: 'Valor' },
  { type: 'text', name: 'code', label: 'Código', placeholder: 'Código' },
  { type: 'text', name: 'parentCode', label: 'Código padre', placeholder: 'Código del padre' },
  { type: 'checkbox', name: 'active', label: 'Parámetro activo' },
];
