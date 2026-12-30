import { html } from 'lit';
import type { AnalysisStatus, FormStatus } from '../core/api/types';

export type StatusValue = FormStatus | AnalysisStatus | null | undefined;

export function formStatusLabel(status: FormStatus | null | undefined): string {
  if (status === 'finish') return 'Finalizado';
  if (status === 'draft') return 'Borrador';
  return 'Sin diligenciar';
}

export function analysisStatusLabel(status: AnalysisStatus | null | undefined): string {
  if (status === 'finish') return 'Finalizado';
  if (status === 'in_progress') return 'En progreso';
  if (status === 'pending') return 'Pendiente';
  return '—';
}

export function renderStatusBadge(label: string, status: StatusValue) {
  const active = status === 'finish';
  const pending = status === 'pending' || status === 'in_progress';
  const color = active
    ? 'border-accent text-accent'
    : pending
      ? 'border-line text-fg'
      : 'border-line text-muted';
  return html`
    <span class="inline-flex items-center border ${color} px-2 py-0.5 text-xs font-bold">
      ${label}
    </span>
  `;
}
