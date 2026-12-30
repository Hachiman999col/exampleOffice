import { LitElement, html, nothing } from 'lit';
import '../../../components/forms/form-template';
import '../../../components/modals/modal-template';
import '../../../components/table';
import type { FormValues } from '../../../components/forms/form.types';
import { createSignal, type Signal } from '../../../shared/context/signal';
import { buildUrl, navigate } from '../../../shared/context/router';
import {
  createCompany,
  listCompanies,
  updateCompany,
} from '../../../shared/core/api/admin';
import {
  COMPANY_COLUMNS,
  COMPANY_CREATE_FIELDS,
  COMPANY_EDIT_FIELDS,
  COMPANY_FILTERS,
  COMPANY_MESSAGES,
  COMPANY_PAGE_SIZE,
  COMPANIES_LIMIT,
} from './constants';
import {
  buildCreateCompanyPayload,
  buildUpdateCompanyPayload,
  companyToFormValues,
  describeApiError,
} from './methods';
import type { CompanyActionDetail, CompanyModalMode, CompanyRow } from './types';

export class CompaniesPage extends LitElement {
  static properties = {
    rows: { state: true },
    loading: { state: true },
    error: { state: true },
    status: { state: true },
    modalMode: { state: true },
    modalError: { state: true },
    submitting: { state: true },
  };

  rows: CompanyRow[] = [];
  loading = true;
  error = '';
  status = '';
  modalMode: CompanyModalMode = null;
  modalError = '';
  submitting = false;

  #editingRow: CompanyRow | null = null;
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
      this.rows = await listCompanies({ limit: COMPANIES_LIMIT });
    } catch (error) {
      this.error = describeApiError(error, COMPANY_MESSAGES.loadError);
    } finally {
      this.loading = false;
    }
  }

  #onRowAction = (event: Event) => {
    const { action, row } = (event as CustomEvent<CompanyActionDetail>).detail;
    if (action === 'edit') {
      this.#openEdit(row);
    } else if (action === 'users') {
      navigate(buildUrl('/users', { company: row.id }));
    }
  };

  #openCreate = () => {
    this.#editingRow = null;
    this.modalError = '';
    this.#formSignal.set({});
    this.modalMode = 'create';
  };

  #openEdit(row: CompanyRow) {
    this.#editingRow = row;
    this.modalError = '';
    this.#formSignal.set(companyToFormValues(row));
    this.modalMode = 'edit';
  }

  #closeModal = () => {
    this.modalMode = null;
    this.modalError = '';
    this.#editingRow = null;
  };

  #submitModal = async () => {
    if (this.submitting) return;
    const values = this.#formSignal.get();

    if (this.modalMode === 'create') {
      const result = buildCreateCompanyPayload(values);
      if (!result.ok) {
        this.modalError = result.error;
        return;
      }

      this.submitting = true;
      this.modalError = '';
      try {
        const created = await createCompany(result.payload);
        this.modalMode = null;
        this.status = `Empresa «${created.name}» creada.`;
        await this.#load();
      } catch (error) {
        this.modalError = describeApiError(error, COMPANY_MESSAGES.saveError);
      } finally {
        this.submitting = false;
      }
      return;
    }

    if (this.modalMode === 'edit' && this.#editingRow) {
      const result = buildUpdateCompanyPayload(values);
      if (!result.ok) {
        this.modalError = result.error;
        return;
      }

      this.submitting = true;
      this.modalError = '';
      try {
        const updated = await updateCompany(this.#editingRow.id, result.payload);
        this.modalMode = null;
        this.#editingRow = null;
        this.status = `Empresa «${updated.name}» actualizada.`;
        await this.#load();
      } catch (error) {
        this.modalError = describeApiError(error, COMPANY_MESSAGES.saveError);
      } finally {
        this.submitting = false;
      }
    }
  };

  #clearModalError = () => {
    if (this.modalError) this.modalError = '';
  };

  protected render() {
    const isEdit = this.modalMode === 'edit';
    const modalFields = isEdit ? COMPANY_EDIT_FIELDS : COMPANY_CREATE_FIELDS;
    const modalTitle = isEdit ? 'Editar empresa' : 'Crear empresa';
    const modalContent = html`
      ${this.modalError
        ? html`<p class="mb-3 text-sm text-accent" role="alert">${this.modalError}</p>`
        : nothing}
      <form-template
        .fields=${modalFields}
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
          <h1 class="text-2xl font-bold text-fg">Empresas</h1>
          <p class="mt-2 text-muted">Empresas registradas y estado de su base de datos.</p>
        </div>
        <button type="button" class="btn btn-accent text-sm" @click=${this.#openCreate}>
          Crear empresa
        </button>
      </div>

      ${this.loading
        ? html`<p class="mt-6 text-sm text-muted" role="status">Cargando empresas…</p>`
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
                label="Lista de empresas"
                .columns=${COMPANY_COLUMNS}
                .rows=${this.rows}
                .filters=${COMPANY_FILTERS}
                page-size=${COMPANY_PAGE_SIZE}
                min-width="56rem"
                empty-message="No hay empresas registradas."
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
        submit-label=${this.submitting ? 'Guardando…' : isEdit ? 'Guardar' : 'Crear'}
        cancel-label="Cancelar"
        ?submit-disabled=${this.submitting}
        .content=${modalContent}
        .onSubmit=${() => void this.#submitModal()}
        .onCancel=${this.#closeModal}
      ></modal-template>
    `;
  }
}

customElements.define('companies-page', CompaniesPage);

declare global {
  interface HTMLElementTagNameMap {
    'companies-page': CompaniesPage;
  }
}
