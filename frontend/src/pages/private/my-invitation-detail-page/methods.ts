import type { InvitationDetail } from '../../../shared/core/api/types';
import { describeApiError, isApiErrorStatus } from '../../../shared/methods/api-error';
import { formatDateTime } from '../../../shared/methods/format-date';
import { analysisStatusLabel, formStatusLabel } from '../../../shared/methods/status-labels';
import { MY_INVITATION_DETAIL_MESSAGES } from './constants';
import type { MetaItem } from './types';

export function detailErrorMessage(error: unknown): string {
  if (isApiErrorStatus(error, 403)) return MY_INVITATION_DETAIL_MESSAGES.forbidden;
  if (isApiErrorStatus(error, 404)) return MY_INVITATION_DETAIL_MESSAGES.notFound;
  return describeApiError(error, MY_INVITATION_DETAIL_MESSAGES.loadError);
}

export function invitationMeta(detail: InvitationDetail): MetaItem[] {
  const items: MetaItem[] = [
    { label: 'Formulario', value: detail.form?.name || detail.typeForm },
    {
      label: 'Estado del formulario',
      value: formStatusLabel(detail.answers?.formStatus),
    },
    {
      label: 'Estado del análisis',
      value: analysisStatusLabel(detail.analysis?.status),
    },
    { label: 'Fecha de creación', value: formatDateTime(detail.dateCreated) },
  ];

  if (detail.answers?.finishedAt) {
    items.push({
      label: 'Finalizado el',
      value: formatDateTime(detail.answers.finishedAt),
    });
  }
  if (detail.lastUpdate) {
    items.push({
      label: 'Última actualización',
      value: formatDateTime(detail.lastUpdate),
    });
  }
  return items;
}

export function answersNotice(detail: InvitationDetail): string {
  const status = detail.answers?.formStatus;
  if (status === 'finish') return MY_INVITATION_DETAIL_MESSAGES.finishedAnswers;
  if (status === 'draft') return MY_INVITATION_DETAIL_MESSAGES.draftAnswers;
  return MY_INVITATION_DETAIL_MESSAGES.noAnswers;
}
