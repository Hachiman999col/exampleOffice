import { html } from 'lit';
import type { FieldDef, FormValues } from '../../../components/forms/form.types';
import type {
  CreateInvitationPayload,
  FormSummary,
  InvitationListItem,
} from '../../../shared/core/api/types';
import { analysisStatusLabel, formStatusLabel, renderStatusBadge } from '../../../shared/methods/status-labels';
import { isUuid } from '../../../shared/validations/uuid';
import type {
  InvitationFormOption,
  InvitationOtpResult,
  InvitationRow,
} from './types';

export { analysisStatusLabel, formStatusLabel, renderStatusBadge };

export const DEFAULT_FORM_LOG_NAME = 'datos_empresa_cuenta_cobro';

export function mapInvitationRow(
  item: InvitationListItem,
  forms: InvitationFormOption[],
): InvitationRow {
  const form = forms.find((candidate) => candidate.id === item.typeForm);
  const user = item.user;
  const clientLabel = user
    ? `${user.name ?? ''} ${user.lastName ?? ''}`.trim() || user.email || item.userId
    : item.userId;
  return {
    ...item,
    formName: form?.name ?? item.typeForm,
    clientLabel,
  };
}

/** Prefer the example form `datos_empresa_cuenta_cobro`, then any active form. */
export function selectDefaultForm<T extends InvitationFormOption>(forms: T[]): T | null {
  if (forms.length === 0) return null;
  const example = forms.find((form) => form.logName === DEFAULT_FORM_LOG_NAME && form.active);
  if (example) return example;
  const active = forms.find((form) => form.active);
  return active ?? forms[0] ?? null;
}

export function buildInvitationFields(
  forms: InvitationFormOption[],
  defaultFormId = '',
): { fields: FieldDef[]; defaultValues: FormValues } {
  const selected = defaultFormId || selectDefaultForm(forms)?.id || '';
  return {
    fields: [
      {
        type: 'select',
        name: 'typeForm',
        label: 'Formulario',
        placeholder: 'Selecciona un formulario',
        options: forms.map((form) => ({
          value: form.id,
          label: `${form.name}${form.active === false ? ' (inactivo)' : ''}`,
        })),
      },
      {
        type: 'text',
        name: 'userId',
        label: 'UUID del cliente',
        hint: 'Pega el identificador del usuario con rol cliente de la empresa.',
        placeholder: '00000000-0000-4000-8000-000000000000',
      },
    ],
    defaultValues: { typeForm: selected, userId: '' },
  };
}

export type InvitationPayloadResult =
  | { ok: true; payload: CreateInvitationPayload }
  | { ok: false; error: string };

export function buildCreateInvitationPayload(
  values: FormValues,
): InvitationPayloadResult {
  const userId = String(values.userId ?? '').trim();
  const typeForm = String(values.typeForm ?? '').trim();

  if (!typeForm) return { ok: false, error: 'Selecciona un formulario.' };
  if (!userId) return { ok: false, error: 'Escribe el UUID del cliente.' };
  if (!isUuid(userId)) return { ok: false, error: 'El UUID del cliente no es válido.' };

  return { ok: true, payload: { userId, typeForm } };
}

/** Full public link from the relative URL returned by the backend. */
export function buildPublicFormUrl(origin: string, url: string): string {
  if (/^https?:\/\//i.test(url)) return url;
  const base = origin.replace(/\/+$/, '');
  const path = url.startsWith('/') ? url : `/${url}`;
  return `${base}${path}`;
}

export function resultFromCreated(invitation: {
  id: string;
  url: string;
  otp: string;
  otpExpiresAt: string;
}): InvitationOtpResult {
  return {
    invitationId: invitation.id,
    url: invitation.url,
    otp: invitation.otp,
    expiresAt: invitation.otpExpiresAt,
  };
}

export function resultFromResend(response: {
  invitationId: string;
  url: string;
  otp: string;
  expiresAt: string;
}): InvitationOtpResult {
  return {
    invitationId: response.invitationId,
    url: response.url,
    otp: response.otp,
    expiresAt: response.expiresAt,
  };
}

export function renderInvitationActions(row: InvitationRow) {
  return html`
    <div class="flex items-center justify-end gap-1">
      <button
        type="button"
        class="btn px-2 py-1 text-xs"
        aria-label=${`Ver invitación de ${row.clientLabel}`}
        title="Ver invitación"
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
      <button
        type="button"
        class="btn px-2 py-1 text-xs"
        aria-label=${`Regenerar OTP de ${row.clientLabel}`}
        title="Regenerar OTP"
        @click=${(event: Event) => {
          (event.currentTarget as HTMLElement).dispatchEvent(
            new CustomEvent('row-action', {
              detail: { action: 'otp', row },
              bubbles: true,
              composed: true,
            }),
          );
        }}
      >
        Regenerar OTP
      </button>
    </div>
  `;
}

export function defaultFormIdFromForms(forms: FormSummary[]): string {
  return selectDefaultForm(forms)?.id ?? '';
}
