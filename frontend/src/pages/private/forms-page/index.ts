import { LitElement, html, nothing } from 'lit';
import '../../../components/forms/form-preview';
import '../../../components/table';
import { getForm, listForms } from '../../../shared/core/api/administrador';
import type { FormTree } from '../../../shared/core/api/types';
import { describeApiError } from '../../../shared/methods/api-error';
import { FORM_COLUMNS, FORM_FILTERS, FORM_MESSAGES, FORM_PAGE_SIZE } from './constants';
import type { FormActionDetail, FormRow } from './types';

export class FormsPage extends LitElement {
  static properties = {
    rows: { state: true },
    loading: { state: true },
    error: { state: true },
    selectedRow: { state: true },
    selectedForm: { state: true },
    previewLoading: { state: true },
    previewError: { state: true },
  };

  rows: FormRow[] = [];
  loading = true;
  error = '';
  selectedRow: FormRow | null = null;
  selectedForm: FormTree | null = null;
  previewLoading = false;
  previewError = '';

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
      this.rows = await listForms();
    } catch (error) {
      this.error = describeApiError(error, FORM_MESSAGES.loadError);
    } finally {
      this.loading = false;
    }
  }

  #onRowAction = async (event: Event) => {
    const { row } = (event as CustomEvent<FormActionDetail>).detail;
    this.selectedRow = row;
    this.selectedForm = null;
    this.previewError = '';
    this.previewLoading = true;
    try {
      this.selectedForm = await getForm(row.id);
    } catch (error) {
      this.previewError = describeApiError(error, FORM_MESSAGES.treeError);
    } finally {
      this.previewLoading = false;
    }
  };

  #closePreview = () => {
    this.selectedRow = null;
    this.selectedForm = null;
    this.previewError = '';
  };

  protected render() {
    return html`
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 class="text-2xl font-bold text-fg">Formularios</h1>
          <p class="mt-2 text-muted">Formularios de la empresa y su estructura.</p>
        </div>
        <button type="button" class="btn text-sm" @click=${() => void this.#load()}>
          Actualizar
        </button>
      </div>

      ${this.loading
        ? html`<p class="mt-6 text-sm text-muted" role="status">Cargando formularios…</p>`
        : nothing}
      ${this.error
        ? html`<p class="mt-6 text-sm text-accent" role="alert">${this.error}</p>`
        : nothing}

      ${!this.loading && !this.error
        ? html`
            <div class="mt-6 min-w-0">
              <data-table
                label="Lista de formularios"
                .columns=${FORM_COLUMNS}
                .rows=${this.rows}
                .filters=${FORM_FILTERS}
                page-size=${FORM_PAGE_SIZE}
                min-width="56rem"
                empty-message="No hay formularios en la empresa."
                @row-action=${this.#onRowAction}
              ></data-table>
            </div>
          `
        : nothing}

      ${this.selectedRow
        ? html`
            <section class="mt-6 border border-line bg-surface p-4">
              <div class="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h2 class="text-sm font-bold text-fg">
                  Vista del formulario: ${this.selectedRow.name}
                </h2>
                <button type="button" class="btn text-xs" @click=${this.#closePreview}>
                  Cerrar
                </button>
              </div>
              ${this.previewLoading
                ? html`<p class="text-sm text-muted" role="status">Cargando formulario…</p>`
                : nothing}
              ${this.previewError
                ? html`<p class="text-sm text-accent" role="alert">${this.previewError}</p>`
                : nothing}
              ${this.selectedForm
                ? html`<form-preview .form=${this.selectedForm}></form-preview>`
                : nothing}
            </section>
          `
        : nothing}
    `;
  }
}

customElements.define('forms-page', FormsPage);

declare global {
  interface HTMLElementTagNameMap {
    'forms-page': FormsPage;
  }
}
