import type { FieldDef } from '../../../components/forms/form.types';
import type { TableColumn, TableFilterField } from '../../../components/table/types';
import { formatDateTime } from '../../../shared/methods/format-date';
import { linksSummary, renderActiveBadge, renderLegalActions } from './methods';
import type { LegalInfoRow } from './types';

export const LEGAL_PAGE_SIZE = 10;

export const LEGAL_MESSAGES = {
  loadError: 'No se pudo cargar la información legal.',
  saveError: 'No se pudo guardar la información legal.',
  deleteError: 'No se pudo eliminar la información legal.',
  downloadError: 'No se pudo descargar el archivo.',
  uploadError: 'No se pudo subir el archivo.',
} as const;

export const LEGAL_COLUMNS: TableColumn<LegalInfoRow>[] = [
  {
    key: 'name',
    label: 'Nombre',
    sticky: true,
    direccionSticky: 'left',
    stylecell: 'font-bold whitespace-nowrap',
  },
  {
    key: 'title',
    label: 'Título',
    stylecell: 'whitespace-nowrap',
  },
  {
    key: 'links',
    label: 'Enlaces',
    stylecell: 'whitespace-nowrap text-muted',
    cell: (value) => linksSummary(value as never),
  },
  {
    key: 'file',
    label: 'Archivo',
    stylecell: 'whitespace-nowrap text-muted',
    cell: (value) => (value ? 'Sí' : '—'),
  },
  {
    key: 'active',
    label: 'Estado',
    stylecell: 'whitespace-nowrap',
    cell: (value) => renderActiveBadge(Boolean(value)),
  },
  {
    key: 'dateCreated',
    label: 'Creado',
    stylecell: 'whitespace-nowrap',
    cell: (value) => formatDateTime(String(value ?? '')),
  },
  {
    key: 'actions',
    label: 'Acciones',
    sticky: true,
    direccionSticky: 'right',
    stylecell: 'text-right',
    cell: (_value, row) => renderLegalActions(row),
  },
];

export const LEGAL_FILTERS: TableFilterField[] = [
  {
    type: 'text',
    name: 'name',
    label: 'Buscar por nombre',
    placeholder: 'Nombre del registro',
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
];

export const LEGAL_FIELDS: FieldDef[] = [
  { type: 'text', name: 'name', label: 'Nombre', placeholder: 'Documentos legales' },
  { type: 'text', name: 'title', label: 'Título', placeholder: 'Información legal' },
  {
    type: 'textarea',
    name: 'content',
    label: 'Contenido',
    rows: 6,
    placeholder: 'Texto de la información legal',
  },
  {
    type: 'list',
    name: 'links',
    label: 'Enlaces',
    itemLabel: 'Enlace',
    addLabel: 'Agregar enlace',
    itemFields: [
      { type: 'text', name: 'label', label: 'Etiqueta', placeholder: 'Cámara de comercio' },
      { type: 'text', name: 'url', label: 'URL', placeholder: 'https://ejemplo.com' },
    ],
  },
  {
    type: 'file',
    name: 'file',
    label: 'Archivo (opcional)',
    accept: '.pdf,.doc,.docx,.png,.jpg,.jpeg,.xml',
  },
];
