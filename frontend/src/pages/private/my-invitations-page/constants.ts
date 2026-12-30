import { html } from 'lit';
import type { TableColumn, TableFilterField } from '../../../components/table/types';
import { formatDateTime } from '../../../shared/methods/format-date';
import { analysisStatusLabel, formStatusLabel, renderStatusBadge } from '../../../shared/methods/status-labels';
import type { MyInvitationRow } from './types';

export const MY_INVITATIONS_PAGE_SIZE = 10;
export const MY_INVITATIONS_LIMIT = 200;

export const MY_INVITATIONS_MESSAGES = {
  loadError: 'No se pudieron cargar tus invitaciones.',
} as const;

function renderViewAction(row: MyInvitationRow) {
  return html`
    <button
      type="button"
      class="btn px-2 py-1 text-xs"
      aria-label=${`Ver invitación ${row.invitationCode}`}
      @click=${(event: Event) => {
        (event.currentTarget as HTMLElement).dispatchEvent(
          new CustomEvent('row-action', {
            detail: { action: 'view', row },
            bubbles: true,
            composed: true,
          }),
        );
      }}
    >
      Ver
    </button>
  `;
}

export const MY_INVITATION_COLUMNS: TableColumn<MyInvitationRow>[] = [
  {
    key: 'dateCreated',
    label: 'Fecha',
    sticky: true,
    direccionSticky: 'left',
    stylecell: 'whitespace-nowrap',
    cell: (value) => formatDateTime(String(value ?? '')),
  },
  {
    key: 'invitationCode',
    label: 'Invitación',
    stylecell: 'whitespace-nowrap font-mono text-xs',
  },
  {
    key: 'formCode',
    label: 'Formulario',
    stylecell: 'whitespace-nowrap font-mono text-xs text-muted',
  },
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
    cell: (_value, row) => renderViewAction(row),
  },
];

export const MY_INVITATION_FILTERS: TableFilterField[] = [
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
