import { html } from 'lit';
import type { TableColumn, TableFilterField } from '../../../components/table/types';
import { formatDateTime } from '../../../shared/methods/format-date';
import { analysisStatusLabel, renderStatusBadge } from '../../../shared/methods/status-labels';
import type { AnalysisRow } from './types';

export const ANALYSIS_PAGE_SIZE = 10;
export const ANALYSIS_LIMIT = 200;

export const ANALYSIS_MESSAGES = {
  loadError: 'No se pudieron cargar los análisis.',
} as const;

function renderViewAction(row: AnalysisRow) {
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
      Ver invitación
    </button>
  `;
}

export const ANALYSIS_COLUMNS: TableColumn<AnalysisRow>[] = [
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
    key: 'themeLabel',
    label: 'Tema',
    stylecell: 'max-w-[18rem]',
  },
  {
    key: 'paidTransportLabel',
    label: 'Transporte pagado',
    stylecell: 'whitespace-nowrap',
  },
  {
    key: 'status',
    label: 'Estado',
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

export const ANALYSIS_FILTERS: TableFilterField[] = [
  {
    type: 'select',
    name: 'status',
    label: 'Estado',
    placeholder: 'Todos',
    options: [
      { value: 'pending', label: 'Pendiente' },
      { value: 'in_progress', label: 'En progreso' },
      { value: 'finish', label: 'Finalizado' },
    ],
  },
  {
    type: 'select',
    name: 'paidTransport',
    label: 'Transporte pagado',
    placeholder: 'Todos',
    options: [
      { value: 'true', label: 'Sí' },
      { value: 'false', label: 'No' },
    ],
  },
  { type: 'text', name: 'theme', label: 'Tema', placeholder: 'Buscar tema' },
];
