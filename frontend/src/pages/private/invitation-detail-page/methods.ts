import type { FieldDef, FormValues } from '../../../components/forms/form.types';
import { ApiError } from '../../../shared/core/api/config';
import type { Analysis, InvitationDetail } from '../../../shared/core/api/types';
import { describeApiError, isApiErrorStatus } from '../../../shared/methods/api-error';
import { formatDateTime } from '../../../shared/methods/format-date';
import { analysisStatusLabel, formStatusLabel } from '../../../shared/methods/status-labels';
import { INVITATION_DETAIL_MESSAGES } from './constants';
import type {
  AnalysisMode,
  AnalysisPayloadResult,
  MetaItem,
} from './types';

export const ANALYSIS_THEME_MAX = 300;
export const ANALYSIS_OBSERVATION_MAX = 5000;

export function buildAnalysisFields(): FieldDef[] {
  return [
    {
      type: 'text',
      name: 'theme',
      label: 'Tema',
      maxLength: ANALYSIS_THEME_MAX,
      hint: 'Tema del análisis (máximo 300 caracteres).',
    },
    {
      type: 'textarea',
      name: 'observation',
      label: 'Observación',
      rows: 5,
      hint: 'Observación del análisis (máximo 5000 caracteres).',
    },
    {
      type: 'checkbox',
      name: 'paidTransport',
      label: 'Transporte pagado',
    },
  ];
}

export function analysisDefaultValues(analysis: Analysis | null): FormValues {
  return {
    theme: analysis?.theme ?? '',
    observation: analysis?.observation ?? '',
    paidTransport: Boolean(analysis?.paidTransport),
  };
}

export function isAnalysisFinished(analysis: Analysis | null | undefined): boolean {
  return analysis?.status === 'finish';
}

export function canFinishAnalysis(detail: InvitationDetail): boolean {
  return (
    detail.answers?.formStatus === 'finish' &&
    detail.analysis !== null &&
    detail.analysis !== undefined &&
    detail.analysis.status !== 'finish'
  );
}

export function buildAnalysisPayload(
  values: FormValues,
  mode: AnalysisMode,
): AnalysisPayloadResult {
  const theme = String(values.theme ?? '').trim();
  const observation = String(values.observation ?? '').trim();

  if (theme.length > ANALYSIS_THEME_MAX) {
    return { ok: false, error: INVITATION_DETAIL_MESSAGES.themeTooLong };
  }
  if (observation.length > ANALYSIS_OBSERVATION_MAX) {
    return { ok: false, error: INVITATION_DETAIL_MESSAGES.observationTooLong };
  }

  return {
    ok: true,
    payload: {
      status: mode === 'finish' ? 'finish' : 'in_progress',
      theme: theme || null,
      observation: observation || null,
      paidTransport: Boolean(values.paidTransport),
    },
  };
}

export function analysisErrorMessage(error: unknown): string {
  if (isApiErrorStatus(error, 404)) return INVITATION_DETAIL_MESSAGES.notFoundAnalysis;
  if (isApiErrorStatus(error, 409)) {
    return error instanceof ApiError && error.message
      ? error.message
      : INVITATION_DETAIL_MESSAGES.finishConflict;
  }
  return describeApiError(error, INVITATION_DETAIL_MESSAGES.updateError);
}

export function invitationErrorMessage(error: unknown): string {
  if (isApiErrorStatus(error, 403)) return INVITATION_DETAIL_MESSAGES.forbidden;
  if (isApiErrorStatus(error, 404)) return INVITATION_DETAIL_MESSAGES.notFound;
  return describeApiError(error, INVITATION_DETAIL_MESSAGES.loadError);
}

export function invitationMeta(detail: InvitationDetail): MetaItem[] {
  const user = detail.user;
  const clientLabel = user
    ? `${user.name ?? ''} ${user.lastName ?? ''}`.trim() || user.email || detail.userId
    : detail.userId;

  const items: MetaItem[] = [
    { label: 'Cliente', value: clientLabel },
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
  return items;
}

export function answersNotice(detail: InvitationDetail): string {
  const status = detail.answers?.formStatus;
  if (status === 'finish') return INVITATION_DETAIL_MESSAGES.finishedAnswers;
  if (status === 'draft') return INVITATION_DETAIL_MESSAGES.draftAnswers;
  return INVITATION_DETAIL_MESSAGES.noAnswers;
}
