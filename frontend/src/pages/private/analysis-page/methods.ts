import type { Analysis } from '../../../shared/core/api/types';
import type { AnalysisRow } from './types';

export function shortUuid(value: string, size = 8): string {
  const text = String(value ?? '');
  return text.length > size ? `${text.slice(0, size)}…` : text;
}

export function mapAnalysisRow(item: Analysis): AnalysisRow {
  return {
    ...item,
    invitationCode: shortUuid(item.uuidInvitacion),
    themeLabel: item.theme?.trim() ? item.theme : '—',
    paidTransportLabel: item.paidTransport ? 'Sí' : 'No',
  };
}
