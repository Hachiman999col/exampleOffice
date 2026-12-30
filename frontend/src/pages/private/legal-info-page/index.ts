import { LitElement, html, nothing } from 'lit';
import '../../../components/forms/form-template';
import '../../../components/modals/modal-template';
import '../../../components/table';
import type { FormValues } from '../../../components/forms/form.types';
import { createSignal, type Signal } from '../../../shared/context/signal';
import {
  createLegalInfo,
  deleteLegalInfo,
  downloadFile,
  listLegalInfo,
  updateLegalInfo,
  uploadFile,
} from '../../../shared/core/api/administrador';
import type { LegalInfo } from '../../../shared/core/api/types';
import { describeApiError } from '../../../shared/methods/api-error';
import {
  LEGAL_COLUMNS,
  LEGAL_FIELDS,
  LEGAL_FILTERS,
  LEGAL_MESSAGES,
  LEGAL_PAGE_SIZE,
} from './constants';
import {
  buildLegalInfoPayload,
  legalInfoToFormValues,
  triggerBlobDownload,
} from './methods';
import type { LegalActionDetail, LegalInfoRow, LegalModalMode } from './types';

export class LegalInfoPage extends LitElement {
  static properties = {
    rows: { state: true },
    loading: { state: true },
    error: { state: true },
    status: { state: true },
    modalMode: { state: true },
    modalError: { state: true },
    submitting: { state: true },
  };

  rows: LegalInfoRow[] = [];
  loading = true;
  error = '';
  status = '';
  modalMode: LegalModalMode = null;
  modalError = '';
  submitting = false;

  #editingItem: LegalInfo | null = null;
  #deletingItem: LegalInfoRow | null = null;
  #formSignal: Signal<FormValues> = createSignal<FormValues>({});

  // Render in light DOM so Tailwind classes and theme tokens apply.
  protected createRenderRoot(): HTMLElement {
    return this;
  }

  connectedCallback() {
    super.connectedCallback();
    void this.#load();
  }

  async #load() {
    this.loading = true;
    this.error = '';
    try {
      this.rows = await listLegalInfo();
    } catch (error) {
      this.error = describeApiError(error, LEGAL_MESSAGES.loadError);
    } finally {
      this.loading = false;
    }
  }

  #onRowAction = (event: Event) => {
    const { action, row } = (event as CustomEvent<LegalActionDetail>).detail;
    if (action === 'edit') {
      this.#openEdit(row);
    } else if (action === 'delete') {
      this.#openDelete(row);
    } else if (action === 'download') {
      void this.#download(row);
    }
  };

  #openCreate = () => {
    this.#editingItem = null;
    this.#deletingItem = null;
    this.modalError = '';
    this.#formSignal.set({ links: [], file: null });
    this.modalMode = 'create';
  };

  #openEdit(row: LegalInfo) {
    this.#editingItem = row;
    this.#deletingItem = null;
    this.modalError = '';
    this.#formSignal.set(legalInfoToFormValues(row));
    this.modalMode = 'edit';
  }

  #openDelete(row: LegalInfoRow) {
    this.#deletingItem = row;
    this.#editingItem = null;
    this.modalError = '';
    this.modalMode = 'delete';
  }

  #closeModal = () => {
    this.modalMode = null;
    this.modalError = '';
    this.#editingItem = null;
    this.#deletingItem = null;
  };

  #clearModalError = () => {
    if (this.modalError) this.modalError = '';
  };

  async #download(row: LegalInfoRow) {
    if (!row.file) return;
    try {
      const blob = await downloadFile(row.file);
      triggerBlobDownload(blob, `archivo-${row.file.slice(0, 8)}`);
      this.status = `Archivo de «${row.name}» descargado.`;
    } catch (error) {
      this.status = describeApiError(error, LEGAL_MESSAGES.downloadError);
    }
  }

  #submitModal = async () => {
    if (this.submitting) return;
    this.modalError = '';

    if (this.modalMode === 'delete' && this.#deletingItem) {
      const target = this.#deletingItem;
      this.submitting = true;
      try {
        await deleteLegalInfo(target.id);
        this.modalMode = null;
        this.#deletingItem = null;
        this.status = `Registro «${target.name}» eliminado.`;
        await this.#load();
      } catch (error) {
        this.modalError = describeApiError(error, LEGAL_MESSAGES.deleteError);
      } finally {
        this.submitting = false;
      }
      return;
    }

    const values = this.#formSignal.get();

    if (this.modalMode === 'create' || this.modalMode === 'edit') {
      const editing = this.modalMode === 'edit' ? this.#editingItem : null;
      const result = buildLegalInfoPayload(values, editing?.file ?? null);
      if (!result.ok) {
        this.modalError = result.error;
        return;
      }

      this.submitting = true;
      try {
        if (result.file) {
          const uploaded = await uploadFile(result.file);
          result.payload.file = uploaded.id;
        }

        if (editing) {
          const updated = await updateLegalInfo(editing.id, result.payload);
          this.status = `Registro «${updated.name}» actualizado.`;
        } else {
          const created = await createLegalInfo(result.payload);
          this.status = `Registro «${created.name}» creado.`;
        }
        this.modalMode = null;
        this.#editingItem = null;
        await this.#load();
      } catch (error) {
        this.modalError = describeApiError(error, LEGAL_MESSAGES.saveError);
      } finally {
        this.submitting = false;
      }
    }
  };

  protected render() {
    const isDelete = this.modalMode === 'delete';
    const isEdit = this.modalMode === 'edit';
    const modalTitle = isDelete
      ? 'Eliminar registro legal'
      : isEdit
        ? 'Editar información legal'
        : 'Crear información legal';
    const submitLabel = this.submitting
      ? 'Guardando…'
      : isDelete
        ? 'Eliminar'
        : isEdit
          ? 'Guardar'
          : 'Crear';

    const modalContent = isDelete
      ? html`
          ${this.modalError
            ? html`<p class="mb-3 text-sm text-accent" role="alert">${this.modalError}</p>`
            : nothing}
          <p class="text-sm text-fg">
            ¿Seguro que quieres eliminar <strong>${this.#deletingItem?.name}</strong>?
          </p>
          <p class="mt-2 text-xs text-muted">Esta acción no se puede deshacer.</p>
        `
      : html`
          ${this.modalError
            ? html`<p class="mb-3 text-sm text-accent" role="alert">${this.modalError}</p>`
            : nothing}
          ${isEdit && this.#editingItem?.file
            ? html`<p class="mb-3 text-xs text-muted">
                Archivo actual: ${this.#editingItem.file}. Si eliges otro, se reemplaza.
              </p>`
            : nothing}
          <form-template
            .fields=${LEGAL_FIELDS}
            .signal=${this.#formSignal}
            @form-change=${this.#clearModalError}
            @form-submit=${(event: Event) => {
              event.preventDefault();
              void this.#submitModal();
            }}
          ></form-template>
        `;

    return html`
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 class="text-2xl font-bold text-fg">Información legal</h1>
          <p class="mt-2 text-muted">Documentos, enlaces y archivos legales de la empresa.</p>
        </div>
        <button type="button" class="btn btn-accent text-sm" @click=${this.#openCreate}>
          Crear registro
        </button>
      </div>

      ${this.loading
        ? html`<p class="mt-6 text-sm text-muted" role="status">Cargando información legal…</p>`
        : nothing}
      ${this.error
        ? html`
            <div class="mt-6 flex flex-wrap items-center gap-3">
              <p class="text-sm text-accent" role="alert">${this.error}</p>
              <button type="button" class="btn text-xs" @click=${() => void this.#load()}>
                Reintentar
              </button>
            </div>
          `
        : nothing}

      ${!this.loading && !this.error
        ? html`
            <div class="mt-6 min-w-0">
              <data-table
                label="Información legal"
                .columns=${LEGAL_COLUMNS}
                .rows=${this.rows}
                .filters=${LEGAL_FILTERS}
                page-size=${LEGAL_PAGE_SIZE}
                min-width="56rem"
                empty-message="No hay registros legales."
                @row-action=${this.#onRowAction}
              ></data-table>
            </div>
          `
        : nothing}

      ${this.status
        ? html`<p class="mt-4 text-sm text-muted" role="status" aria-live="polite">${this.status}</p>`
        : nothing}

      <modal-template
        ?open=${this.modalMode !== null}
        title=${modalTitle}
        submit-label=${submitLabel}
        cancel-label="Cancelar"
        ?submit-disabled=${this.submitting}
        .content=${modalContent}
        .onSubmit=${() => void this.#submitModal()}
        .onCancel=${this.#closeModal}
      ></modal-template>
    `;
  }
}

customElements.define('legal-info-page', LegalInfoPage);

declare global {
  interface HTMLElementTagNameMap {
    'legal-info-page': LegalInfoPage;
  }
}
