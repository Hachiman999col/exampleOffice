import { LitElement, html, nothing } from 'lit';
import '../../../components/forms/form-template';
import '../../../components/modals/modal-template';
import '../../../components/table';
import type { FormValues } from '../../../components/forms/form.types';
import { createSignal, type Signal } from '../../../shared/context/signal';
import {
  createCompanyParam,
  deleteCompanyParam,
  getParams,
  listCompanyParams,
  updateCompanyParam,
} from '../../../shared/core/api/administrador';
import type { CompanyParam, EffectiveParam } from '../../../shared/core/api/types';
import { describeApiError } from '../../../shared/methods/api-error';
import {
  COMPANY_PARAM_COLUMNS,
  COMPANY_PARAM_FIELDS,
  COMPANY_PARAM_FILTERS,
  COMPANY_PARAM_MESSAGES,
  EFFECTIVE_PARAM_COLUMNS,
  EFFECTIVE_PARAM_FILTERS,
  PARAM_PAGE_SIZE,
} from './constants';
import {
  buildCompanyParamPayload,
  companyParamToFormValues,
  mapEffectiveRow,
} from './methods';
import type {
  CompanyParamActionDetail,
  CompanyParamModalMode,
  CompanyParamRow,
  EffectiveParamRow,
} from './types';

export class CompanyParamsPage extends LitElement {
  static properties = {
    rows: { state: true },
    effectiveRows: { state: true },
    loading: { state: true },
    error: { state: true },
    status: { state: true },
    modalMode: { state: true },
    modalError: { state: true },
    submitting: { state: true },
  };

  rows: CompanyParamRow[] = [];
  effectiveRows: EffectiveParamRow[] = [];
  loading = true;
  error = '';
  status = '';
  modalMode: CompanyParamModalMode = null;
  modalError = '';
  submitting = false;

  #editingItem: CompanyParam | null = null;
  #deletingItem: CompanyParamRow | null = null;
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
      const [companyParams, effective]: [CompanyParam[], EffectiveParam[]] = await Promise.all([
        listCompanyParams(),
        getParams(),
      ]);
      this.rows = companyParams;
      this.effectiveRows = effective.map(mapEffectiveRow);
    } catch (error) {
      this.error = describeApiError(error, COMPANY_PARAM_MESSAGES.loadError);
    } finally {
      this.loading = false;
    }
  }

  #onRowAction = (event: Event) => {
    const { action, row } = (event as CustomEvent<CompanyParamActionDetail>).detail;
    if (action === 'edit') {
      this.#openEdit(row);
    } else {
      this.#openDelete(row);
    }
  };

  #openCreate = () => {
    this.#editingItem = null;
    this.#deletingItem = null;
    this.modalError = '';
    this.#formSignal.set({ active: true });
    this.modalMode = 'create';
  };

  #openEdit(row: CompanyParam) {
    this.#editingItem = row;
    this.#deletingItem = null;
    this.modalError = '';
    this.#formSignal.set(companyParamToFormValues(row));
    this.modalMode = 'edit';
  }

  #openDelete(row: CompanyParamRow) {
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

  #submitModal = async () => {
    if (this.submitting) return;
    this.modalError = '';

    if (this.modalMode === 'delete' && this.#deletingItem) {
      const target = this.#deletingItem;
      this.submitting = true;
      try {
        await deleteCompanyParam(target.id);
        this.modalMode = null;
        this.#deletingItem = null;
        this.status = `Parámetro «${target.name}» eliminado.`;
        await this.#load();
      } catch (error) {
        this.modalError = describeApiError(error, COMPANY_PARAM_MESSAGES.deleteError);
      } finally {
        this.submitting = false;
      }
      return;
    }

    if (this.modalMode === 'create' || this.modalMode === 'edit') {
      const result = buildCompanyParamPayload(this.#formSignal.get());
      if (!result.ok) {
        this.modalError = result.error;
        return;
      }

      this.submitting = true;
      try {
        if (this.modalMode === 'edit' && this.#editingItem) {
          const updated = await updateCompanyParam(this.#editingItem.id, result.payload);
          this.status = `Parámetro «${updated.name}» actualizado.`;
        } else {
          const created = await createCompanyParam(result.payload);
          this.status = `Parámetro «${created.name}» creado.`;
        }
        this.modalMode = null;
        this.#editingItem = null;
        await this.#load();
      } catch (error) {
        this.modalError = describeApiError(error, COMPANY_PARAM_MESSAGES.saveError);
      } finally {
        this.submitting = false;
      }
    }
  };

  protected render() {
    const isDelete = this.modalMode === 'delete';
    const isEdit = this.modalMode === 'edit';
    const modalTitle = isDelete
      ? 'Eliminar parámetro'
      : isEdit
        ? 'Editar parámetro'
        : 'Crear parámetro';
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
            ¿Seguro que quieres eliminar el parámetro
            <strong>${this.#deletingItem?.name}</strong>?
          </p>
        `
      : html`
          ${this.modalError
            ? html`<p class="mb-3 text-sm text-accent" role="alert">${this.modalError}</p>`
            : nothing}
          <form-template
            .fields=${COMPANY_PARAM_FIELDS}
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
          <h1 class="text-2xl font-bold text-fg">Parámetros</h1>
          <p class="mt-2 text-muted">Parámetros propios de la empresa y lista efectiva.</p>
        </div>
        <button type="button" class="btn btn-accent text-sm" @click=${this.#openCreate}>
          Crear parámetro
        </button>
      </div>

      ${this.loading
        ? html`<p class="mt-6 text-sm text-muted" role="status">Cargando parámetros…</p>`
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
            <section class="mt-6 min-w-0">
              <h2 class="mb-3 text-sm font-bold text-fg">Parámetros de la empresa</h2>
              <data-table
                label="Parámetros de la empresa"
                .columns=${COMPANY_PARAM_COLUMNS}
                .rows=${this.rows}
                .filters=${COMPANY_PARAM_FILTERS}
                page-size=${PARAM_PAGE_SIZE}
                min-width="56rem"
                empty-message="No hay parámetros propios de la empresa."
                @row-action=${this.#onRowAction}
              ></data-table>
            </section>

            <section class="mt-8 min-w-0">
              <h2 class="mb-3 text-sm font-bold text-fg">Lista efectiva</h2>
              <data-table
                label="Lista efectiva de parámetros"
                .columns=${EFFECTIVE_PARAM_COLUMNS}
                .rows=${this.effectiveRows}
                .filters=${EFFECTIVE_PARAM_FILTERS}
                page-size=${PARAM_PAGE_SIZE}
                min-width="56rem"
                empty-message="No hay parámetros efectivos."
              ></data-table>
            </section>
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

customElements.define('company-params-page', CompanyParamsPage);

declare global {
  interface HTMLElementTagNameMap {
    'company-params-page': CompanyParamsPage;
  }
}
