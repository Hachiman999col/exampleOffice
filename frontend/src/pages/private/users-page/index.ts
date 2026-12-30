import { LitElement, html, nothing } from 'lit';
import '../../../components/forms/form-template';
import '../../../components/modals/modal-template';
import '../../../components/table';
import type { FormValues } from '../../../components/forms/form.types';
import { createSignal, type Signal, type Unsubscribe } from '../../../shared/context/signal';
import {
  buildUrl,
  getSearchParam,
  navigate,
  subscribeSearch,
} from '../../../shared/context/router';
import {
  createUser,
  deleteUser,
  getParams,
  listCompanies,
  listUsers,
  updateCompany,
  updateUser,
} from '../../../shared/core/api/admin';
import type { Company, User } from '../../../shared/core/api/types';
import { describeApiError } from '../../../shared/methods/api-error';
import { USER_COLUMNS, USER_FILTERS, USER_MESSAGES, USER_PAGE_SIZE, USERS_LIMIT } from './constants';
import {
  FALLBACK_DOCUMENT_TYPES,
  buildCreateUserFields,
  buildCreateUserPayload,
  buildEditUserFields,
  buildUpdateUserPayload,
  mapUserRow,
  userToEditFormValues,
} from './methods';
import type {
  DocumentTypeOption,
  UserActionDetail,
  UserModalMode,
  UserRow,
} from './types';

export class UsersPage extends LitElement {
  static properties = {
    rows: { state: true },
    companies: { state: true },
    documentTypes: { state: true },
    loading: { state: true },
    error: { state: true },
    status: { state: true },
    companyFilter: { state: true },
    modalMode: { state: true },
    modalError: { state: true },
    submitting: { state: true },
  };

  rows: UserRow[] = [];
  companies: Company[] = [];
  documentTypes: DocumentTypeOption[] = [...FALLBACK_DOCUMENT_TYPES];
  loading = true;
  error = '';
  status = '';
  companyFilter = '';
  modalMode: UserModalMode = null;
  modalError = '';
  submitting = false;

  #editingUser: User | null = null;
  #deletingUser: UserRow | null = null;
  #formSignal: Signal<FormValues> = createSignal<FormValues>({});
  #unsubscribeSearch?: Unsubscribe;

  // Render in light DOM so Tailwind classes and theme tokens apply.
  protected createRenderRoot(): HTMLElement {
    return this;
  }

  connectedCallback() {
    super.connectedCallback();
    this.companyFilter = getSearchParam('company') ?? '';
    this.#unsubscribeSearch = subscribeSearch((search) => {
      this.companyFilter = getSearchParam('company', search) ?? '';
    });
    void this.#loadData();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.#unsubscribeSearch?.();
    this.#unsubscribeSearch = undefined;
  }

  async #loadData() {
    this.loading = true;
    this.error = '';
    try {
      const [companies, users] = await Promise.all([
        listCompanies({ limit: USERS_LIMIT }),
        listUsers({ limit: USERS_LIMIT }),
      ]);
      this.companies = companies;
      this.rows = users.map(mapUserRow);
      if (this.companyFilter && !companies.some((company) => company.id === this.companyFilter)) {
        this.companyFilter = '';
      }
    } catch (error) {
      this.error = describeApiError(error, USER_MESSAGES.loadError);
    } finally {
      this.loading = false;
    }
  }

  async #loadDocumentTypes(companyId: string) {
    if (!companyId) {
      this.documentTypes = [...FALLBACK_DOCUMENT_TYPES];
      return;
    }
    try {
      const params = await getParams({ type: 'documentType' }, { companyId });
      const options = params
        .map((param) => ({
          value: String(param.value ?? param.code ?? param.name),
          label: param.label ?? param.name,
        }))
        .filter((option) => option.value);
      this.documentTypes = options.length > 0 ? options : [...FALLBACK_DOCUMENT_TYPES];
    } catch {
      this.documentTypes = [...FALLBACK_DOCUMENT_TYPES];
    }

    const current = String(this.#formSignal.get().typeDocument ?? '');
    if (current && !this.documentTypes.some((option) => option.value === current)) {
      this.documentTypes = [...this.documentTypes, { value: current, label: current }];
    }
  }

  #filteredRows(): UserRow[] {
    if (!this.companyFilter) return this.rows;
    return this.rows.filter((row) =>
      (row.companies ?? []).some((company) => company.id === this.companyFilter),
    );
  }

  #onCompanyFilterChange = (event: Event) => {
    const value = (event.target as HTMLSelectElement).value;
    this.companyFilter = value;
    navigate(buildUrl('/users', { company: value }), { replace: true });
  };

  #clearCompanyFilter = () => {
    this.companyFilter = '';
    navigate('/users', { replace: true });
  };

  #onRowAction = (event: Event) => {
    const { action, row } = (event as CustomEvent<UserActionDetail>).detail;
    if (action === 'edit') {
      void this.#openEdit(row);
    } else {
      this.#openDelete(row);
    }
  };

  async #openCreate() {
    this.#editingUser = null;
    this.#deletingUser = null;
    this.modalError = '';
    const defaultCompany =
      this.companyFilter || (this.companies.length === 1 ? this.companies[0].id : '');
    this.#formSignal.set({ company: defaultCompany, typeDocument: '', Rol: '' });
    this.modalMode = 'create';
    await this.#loadDocumentTypes(defaultCompany);
  }

  async #openEdit(user: User) {
    this.#editingUser = user;
    this.#deletingUser = null;
    this.modalError = '';
    this.#formSignal.set(userToEditFormValues(user));
    this.modalMode = 'edit';
    await this.#loadDocumentTypes(user.companies?.[0]?.id ?? '');
  }

  #openDelete(row: UserRow) {
    this.#deletingUser = row;
    this.#editingUser = null;
    this.modalError = '';
    this.modalMode = 'delete';
  }

  #closeModal = () => {
    this.modalMode = null;
    this.modalError = '';
    this.#editingUser = null;
    this.#deletingUser = null;
  };

  #clearModalError = () => {
    if (this.modalError) this.modalError = '';
  };

  #submitModal = async () => {
    if (this.submitting) return;
    this.modalError = '';

    if (this.modalMode === 'delete' && this.#deletingUser) {
      const target = this.#deletingUser;
      this.submitting = true;
      try {
        await deleteUser(target.id);
        this.modalMode = null;
        this.#deletingUser = null;
        this.status = `Usuario «${target.name} ${target.lastName}» eliminado.`;
        await this.#loadData();
      } catch (error) {
        this.modalError = describeApiError(error, USER_MESSAGES.deleteError);
      } finally {
        this.submitting = false;
      }
      return;
    }

    const values = this.#formSignal.get();

    if (this.modalMode === 'create') {
      const result = buildCreateUserPayload(values);
      if (!result.ok) {
        this.modalError = result.error;
        return;
      }

      this.submitting = true;
      try {
        const created = await createUser(result.payload);
        let responsibleNote = '';
        const companyId = result.payload.companies?.[0];
        const company = this.companies.find((item) => item.id === companyId);
        if (created.Rol === 'Administrador' && company && !company.mainResponsible) {
          try {
            await updateCompany(company.id, { mainResponsible: created.id });
            responsibleNote = ' Quedó como responsable principal de la empresa.';
          } catch (error) {
            responsibleNote = ` No se pudo asignar como responsable principal: ${describeApiError(
              error,
              'error desconocido',
            )}`;
          }
        }
        this.modalMode = null;
        this.status = `Usuario «${created.name} ${created.lastName}» creado.${responsibleNote}`;
        await this.#loadData();
      } catch (error) {
        this.modalError = describeApiError(error, USER_MESSAGES.saveError);
      } finally {
        this.submitting = false;
      }
      return;
    }

    if (this.modalMode === 'edit' && this.#editingUser) {
      const original = this.#editingUser;
      const result = buildUpdateUserPayload(values, original);
      if (!result.ok) {
        this.modalError = result.error;
        return;
      }

      this.submitting = true;
      try {
        const updated = await updateUser(original.id, result.payload);
        this.modalMode = null;
        this.#editingUser = null;
        this.status = `Usuario «${updated.name} ${updated.lastName}» actualizado.`;
        await this.#loadData();
      } catch (error) {
        this.modalError = describeApiError(error, USER_MESSAGES.saveError);
      } finally {
        this.submitting = false;
      }
    }
  };

  protected render() {
    const isDelete = this.modalMode === 'delete';
    const isEdit = this.modalMode === 'edit';
    const createFields = buildCreateUserFields(this.documentTypes, this.companies);
    const editFields = buildEditUserFields(this.documentTypes, this.companies);
    const modalFields = isEdit ? editFields : createFields;
    const modalTitle = isDelete
      ? 'Eliminar usuario'
      : isEdit
        ? 'Editar usuario'
        : 'Crear usuario';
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
            ¿Seguro que quieres eliminar a
            <strong>${this.#deletingUser?.name} ${this.#deletingUser?.lastName}</strong>?
          </p>
          <p class="mt-2 text-xs text-muted">Esta acción no se puede deshacer.</p>
        `
      : html`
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
          <h1 class="text-2xl font-bold text-fg">Usuarios</h1>
          <p class="mt-2 text-muted">Usuarios registrados y su empresa asignada.</p>
        </div>
        <button type="button" class="btn btn-accent text-sm" @click=${() => void this.#openCreate()}>
          Crear usuario
        </button>
      </div>

      <div class="mt-6 flex flex-wrap items-end gap-3">
        <label class="flex flex-col gap-1.5 text-sm text-muted">
          Empresa
          <select
            class="field-input text-sm"
            @change=${this.#onCompanyFilterChange}
          >
            <option value="" ?selected=${this.companyFilter === ''}>Todas las empresas</option>
            ${this.companies.map(
              (company) => html`
                <option value=${company.id} ?selected=${company.id === this.companyFilter}>
                  ${company.name}
                </option>
              `,
            )}
          </select>
        </label>
        ${this.companyFilter
          ? html`<button type="button" class="btn text-xs" @click=${this.#clearCompanyFilter}>
              Quitar filtro de empresa
            </button>`
          : nothing}
      </div>

      ${this.loading
        ? html`<p class="mt-6 text-sm text-muted" role="status">Cargando usuarios…</p>`
        : nothing}
      ${this.error
        ? html`
            <div class="mt-6 flex flex-wrap items-center gap-3">
              <p class="text-sm text-accent" role="alert">${this.error}</p>
              <button type="button" class="btn text-xs" @click=${() => void this.#loadData()}>
                Reintentar
              </button>
            </div>
          `
        : nothing}

      ${!this.loading && !this.error
        ? html`
            <div class="mt-6 min-w-0">
              <data-table
                label="Lista de usuarios"
                .columns=${USER_COLUMNS}
                .rows=${this.#filteredRows()}
                .filters=${USER_FILTERS}
                page-size=${USER_PAGE_SIZE}
                min-width="56rem"
                empty-message="No hay usuarios para mostrar."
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

customElements.define('users-page', UsersPage);

declare global {
  interface HTMLElementTagNameMap {
    'users-page': UsersPage;
  }
}
