import { html } from 'lit';
import arrowDownTrayOutline from 'heroicons/24/outline/arrow-down-tray.svg?raw';
import pencilSquareOutline from 'heroicons/24/outline/pencil-square.svg?raw';
import trashOutline from 'heroicons/24/outline/trash.svg?raw';
import '../../../components/ui/icons/index';
import type { FormValues } from '../../../components/forms/form.types';
import type {
  CreateLegalInfoPayload,
  LegalInfo,
  LegalLink,
} from '../../../shared/core/api/types';
import type { LegalAction, LegalActionDetail, LegalInfoRow } from './types';

const ACTION_BUTTON_CLASS =
  'flex h-7 w-7 cursor-pointer items-center justify-center border border-transparent text-muted hover:border-line hover:bg-base hover:text-accent';

function emitRowAction(action: LegalAction, row: LegalInfoRow) {
  return (event: Event) => {
    const target = event.currentTarget as HTMLElement;
    target.dispatchEvent(
      new CustomEvent<LegalActionDetail>('row-action', {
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
      ${active ? 'Activo' : 'Inactivo'}
    </span>
  `;
}

export function renderLegalActions(row: LegalInfoRow) {
  return html`
    <div class="flex items-center justify-end gap-1">
      <button
        type="button"
        class=${ACTION_BUTTON_CLASS}
        aria-label=${`Editar ${row.name}`}
        title="Editar"
        @click=${emitRowAction('edit', row)}
      >
        <ui-icon .svg=${pencilSquareOutline} size="sm"></ui-icon>
      </button>
      ${row.file
        ? html`
            <button
              type="button"
              class=${ACTION_BUTTON_CLASS}
              aria-label=${`Descargar archivo de ${row.name}`}
              title="Descargar archivo"
              @click=${emitRowAction('download', row)}
            >
              <ui-icon .svg=${arrowDownTrayOutline} size="sm"></ui-icon>
            </button>
          `
        : null}
      <button
        type="button"
        class=${ACTION_BUTTON_CLASS}
        aria-label=${`Eliminar ${row.name}`}
        title="Eliminar"
        @click=${emitRowAction('delete', row)}
      >
        <ui-icon .svg=${trashOutline} size="sm"></ui-icon>
      </button>
    </div>
  `;
}

export function linksSummary(links: LegalLink[] | null | undefined): string {
  const list = links ?? [];
  if (list.length === 0) return '—';
  if (list.length === 1) return list[0].label || list[0].url;
  return `${list.length} enlaces`;
}

export function legalInfoToFormValues(item: LegalInfo): FormValues {
  return {
    name: item.name,
    title: item.title,
    content: item.content,
    links: (item.links ?? []).map((link) => ({ label: link.label, url: link.url })),
    file: null,
  };
}

function cleanLinks(raw: unknown): LegalLink[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      const record = (item ?? {}) as Record<string, unknown>;
      return {
        label: String(record.label ?? '').trim(),
        url: String(record.url ?? '').trim(),
      };
    })
    .filter((link) => link.label !== '' || link.url !== '');
}

export type LegalPayloadResult =
  | { ok: true; payload: CreateLegalInfoPayload; file: File | null }
  | { ok: false; error: string };

export function buildLegalInfoPayload(
  values: FormValues,
  existingFile: string | null = null,
): LegalPayloadResult {
  const name = String(values.name ?? '').trim();
  const title = String(values.title ?? '').trim();
  const content = String(values.content ?? '').trim();

  if (!name) return { ok: false, error: 'Escribe el nombre del registro.' };
  if (!title) return { ok: false, error: 'Escribe el título.' };
  if (!content) return { ok: false, error: 'Escribe el contenido.' };

  const links = cleanLinks(values.links);
  const invalid = links.find((link) => !link.label || !link.url);
  if (invalid) {
    return { ok: false, error: 'Cada enlace debe tener etiqueta y URL.' };
  }

  const file = values.file instanceof File ? values.file : null;
  const payload: CreateLegalInfoPayload = { name, title, content, links };
  if (existingFile) payload.file = existingFile;

  return { ok: true, payload, file };
}

/** Rename a downloaded blob with the original file name and trigger the browser download. */
export function triggerBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
