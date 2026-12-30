import { html } from 'lit';
import pencilSquareOutline from 'heroicons/24/outline/pencil-square.svg?raw';
import trashOutline from 'heroicons/24/outline/trash.svg?raw';
import '../../../components/ui/icons/index';
import type { FormValues } from '../../../components/forms/form.types';
import type {
  CompanyParam,
  CreateCompanyParamPayload,
  EffectiveParam,
} from '../../../shared/core/api/types';
import type {
  CompanyParamAction,
  CompanyParamActionDetail,
  CompanyParamRow,
  EffectiveParamRow,
} from './types';

const ACTION_BUTTON_CLASS =
  'flex h-7 w-7 cursor-pointer items-center justify-center border border-transparent text-muted hover:border-line hover:bg-base hover:text-accent';

function emitRowAction(action: CompanyParamAction, row: CompanyParamRow) {
  return (event: Event) => {
    const target = event.currentTarget as HTMLElement;
    target.dispatchEvent(
      new CustomEvent<CompanyParamActionDetail>('row-action', {
        detail: { action, row },
        bubbles: true,
        composed: true,
      }),
    );
  };
}

export function renderParamActions(row: CompanyParamRow) {
  return html`
    <div class="flex items-center justify-end gap-1">
      <button
        type="button"
        class=${ACTION_BUTTON_CLASS}
        aria-label=${`Editar parámetro ${row.name}`}
        title="Editar"
        @click=${emitRowAction('edit', row)}
      >
        <ui-icon .svg=${pencilSquareOutline} size="sm"></ui-icon>
      </button>
      <button
        type="button"
        class=${ACTION_BUTTON_CLASS}
        aria-label=${`Eliminar parámetro ${row.name}`}
        title="Eliminar"
        @click=${emitRowAction('delete', row)}
      >
        <ui-icon .svg=${trashOutline} size="sm"></ui-icon>
      </button>
    </div>
  `;
}

export function companyParamToFormValues(item: CompanyParam): FormValues {
  return {
    type: item.type,
    name: item.name,
    label: item.label ?? '',
    value: item.value ?? '',
    code: item.code ?? '',
    parentCode: item.parentCode ?? '',
    active: item.active,
  };
}

export type CompanyParamPayloadResult =
  | { ok: true; payload: CreateCompanyParamPayload }
  | { ok: false; error: string };

/** Builds the payload for POST/PATCH /company-params. */
export function buildCompanyParamPayload(values: FormValues): CompanyParamPayloadResult {
  const type = String(values.type ?? '').trim();
  const name = String(values.name ?? '').trim();
  if (!type) return { ok: false, error: 'Escribe el tipo de parámetro.' };
  if (!name) return { ok: false, error: 'Escribe el nombre del parámetro.' };

  const optional = (key: string) => {
    const text = String(values[key] ?? '').trim();
    return text === '' ? null : text;
  };

  return {
    ok: true,
    payload: {
      type,
      name,
      label: optional('label'),
      value: optional('value'),
      code: optional('code'),
      parentCode: optional('parentCode'),
      active: Boolean(values.active),
    },
  };
}

export function mapEffectiveRow(param: EffectiveParam): EffectiveParamRow {
  return {
    ...param,
    sourceLabel: param.source === 'company' ? 'Empresa' : 'Global',
  };
}

export function renderActiveBadge(active: boolean) {
  const color = active ? 'border-accent text-accent' : 'border-line text-muted';
  return html`
    <span class="inline-flex items-center border ${color} px-2 py-0.5 text-xs font-bold">
      ${active ? 'Activo' : 'Inactivo'}
    </span>
  `;
}
