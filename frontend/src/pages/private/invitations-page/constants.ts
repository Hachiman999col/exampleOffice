import type { TableColumn, TableFilterField } from '../../../components/table/types';
import { formatDateTime } from '../../../shared/methods/format-date';
import {
  analysisStatusLabel,
  formStatusLabel,
  renderInvitationActions,
  renderStatusBadge,
} from './methods';
import type { InvitationRow } from './types';

export const INVITATION_PAGE_SIZE = 10;
export const INVITATIONS_LIMIT = 500;

export const INVITATION_MESSAGES = {
  loadError: 'No se pudieron cargar las invitaciones.',
  saveError: 'No se pudo crear la invitación.',
  otpError: 'No se pudo regenerar el OTP.',
  previewError: 'No se pudo cargar la vista previa del formulario.',
  copyError: 'No se pudo copiar al portapapeles.',
} as const;

export const INVITATION_COLUMNS: TableColumn<InvitationRow>[] = [
  {
    key: 'dateCreated',
    label: 'Fecha',
    sticky: true,
    direccionSticky: 'left',
    stylecell: 'whitespace-nowrap',
    cell: (value) => formatDateTime(String(value ?? '')),
  },
  { key: 'clientLabel', label: 'Cliente', stylecell: 'whitespace-nowrap' },
  { key: 'formName', label: 'Formulario', stylecell: 'whitespace-nowrap text-muted' },
  {
    key: 'formStatus',
    label: 'Formulario',
    stylecell: 'whitespace-nowrap',
    cell: (value) => renderStatusBadge(formStatusLabel(value as never), value as never),
  },
  {
    key: 'analysisStatus',
    label: 'Análisis',
    stylecell: 'whitespace-nowrap',
    cell: (value) => renderStatusBadge(analysisStatusLabel(value as never), value as never),
  },
  {
    key: 'actions',
    label: 'Acciones',
    sticky: true,
    direccionSticky: 'right',
    stylecell: 'text-right',
    cell: (_value, row) => renderInvitationActions(row),
  },
];

export const INVITATION_FILTERS: TableFilterField[] = [
  { type: 'text', name: 'formName', label: 'Formulario', placeholder: 'Nombre del formulario' },
  {
    type: 'select',
    name: 'analysisStatus',
    label: 'Estado del análisis',
    placeholder: 'Todos',
    options: [
      { value: 'pending', label: 'Pendiente' },
      { value: 'in_progress', label: 'En progreso' },
      { value: 'finish', label: 'Finalizado' },
    ],
  },
];

export const INVITATION_LIST_COLUMNS = INVITATION_COLUMNS;
