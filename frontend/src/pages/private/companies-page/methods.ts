import { html } from 'lit';
import pencilSquareOutline from 'heroicons/24/outline/pencil-square.svg?raw';
import usersOutline from 'heroicons/24/outline/users.svg?raw';
import '../../../components/ui/icons/index';
import type { FormValues } from '../../../components/forms/form.types';
import { describeApiError } from '../../../shared/methods/api-error';
import type {
  CreateCompanyPayload,
  UpdateCompanyPayload,
} from '../../../shared/core/api/types';
import type { CompanyAction, CompanyActionDetail, CompanyRow } from './types';

const ACTION_BUTTON_CLASS =
  'flex h-7 w-7 cursor-pointer items-center justify-center border border-transparent text-muted hover:border-line hover:bg-base hover:text-accent';

function emitRowAction(action: CompanyAction, row: CompanyRow) {
  return (event: Event) => {
    const target = event.currentTarget as HTMLElement;
    target.dispatchEvent(
      new CustomEvent<CompanyActionDetail>('row-action', {
        detail: { action, row },
        bubbles: true,
        composed: true,
      }),
    );
  };
}

export function renderActiveBadge(active: boolean) {
  const color = active ? 'border-accent text-accent' : 'border-line text-muted';
  return html`
    <span class="inline-flex items-center border ${color} px-2 py-0.5 text-xs font-bold">
      ${active ? 'Activa' : 'Inactiva'}
    </span>
  `;
}

export function renderCompanyActions(row: CompanyRow) {
  return html`
    <div class="flex items-center justify-end gap-1">
      <button
        type="button"
        class=${ACTION_BUTTON_CLASS}
        aria-label=${`Editar a ${row.name}`}
        title="Editar"
        @click=${emitRowAction('edit', row)}
      >
        <ui-icon .svg=${pencilSquareOutline} size="sm"></ui-icon>
      </button>
      <button
        type="button"
        class=${ACTION_BUTTON_CLASS}
        aria-label=${`Ver usuarios de ${row.name}`}
        title="Usuarios"
        @click=${emitRowAction('users', row)}
      >
        <ui-icon .svg=${usersOutline} size="sm"></ui-icon>
      </button>
    </div>
  `;
}

export function companyToFormValues(company: CompanyRow): FormValues {
  return {
    name: company.name,
    legalName: company.legalName ?? '',
    nit: company.nit ?? '',
    active: company.active,
  };
}

export type CompanyPayloadResult<T> =
  | { ok: true; payload: T }
  | { ok: false; error: string };

/** Builds the payload for POST /companies from the create modal values. */
export function buildCreateCompanyPayload(
  values: FormValues,
): CompanyPayloadResult<CreateCompanyPayload> {
  const name = String(values.name ?? '').trim();
  if (!name) return { ok: false, error: 'El nombre de la empresa es obligatorio.' };

  const slug = String(values.slug ?? '').trim();
  const legalName = String(values.legalName ?? '').trim();
  const nit = String(values.nit ?? '').trim();

  const payload: CreateCompanyPayload = { name };
  if (slug) payload.slug = slug;
  if (legalName) payload.legalName = legalName;
  if (nit) payload.nit = nit;

  return { ok: true, payload };
}

/** Builds the payload for PATCH /companies/:id from the edit modal values. */
export function buildUpdateCompanyPayload(
  values: FormValues,
): CompanyPayloadResult<UpdateCompanyPayload> {
  const name = String(values.name ?? '').trim();
  if (!name) return { ok: false, error: 'El nombre de la empresa es obligatorio.' };

  const legalName = String(values.legalName ?? '').trim();
  const nit = String(values.nit ?? '').trim();

  return {
    ok: true,
    payload: {
      name,
      legalName: legalName || null,
      nit: nit || null,
      active: Boolean(values.active),
    },
  };
}

export { describeApiError };
