import { html } from 'lit';
import eyeOutline from 'heroicons/24/outline/eye.svg?raw';
import '../../../components/ui/icons/index';
import type { FormRow } from './types';

const ACTION_BUTTON_CLASS =
  'flex h-7 w-7 cursor-pointer items-center justify-center border border-transparent text-muted hover:border-line hover:bg-base hover:text-accent';

export function renderFormActions(row: FormRow) {
  return html`
    <div class="flex items-center justify-end gap-1">
      <button
        type="button"
        class=${ACTION_BUTTON_CLASS}
        aria-label=${`Ver formulario ${row.name}`}
        title="Ver formulario"
        @click=${(event: Event) => {
          const target = event.currentTarget as HTMLElement;
          target.dispatchEvent(
            new CustomEvent('row-action', {
              detail: { action: 'view', row },
              bubbles: true,
              composed: true,
            }),
          );
        }}
      >
        <ui-icon .svg=${eyeOutline} size="sm"></ui-icon>
      </button>
    </div>
  `;
}

export function renderFormStatus(active: boolean) {
  const color = active ? 'border-accent text-accent' : 'border-line text-muted';
  return html`
    <span class="inline-flex items-center border ${color} px-2 py-0.5 text-xs font-bold">
      ${active ? 'Activo' : 'Inactivo'}
    </span>
  `;
}
