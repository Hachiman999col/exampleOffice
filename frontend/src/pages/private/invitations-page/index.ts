import { LitElement, html, nothing } from 'lit';
import '../../../components/forms/form-preview';
import '../../../components/forms/form-template';
import '../../../components/modals/modal-template';
import '../../../components/table';
import type { FormValues } from '../../../components/forms/form.types';
import { createSignal, type Signal } from '../../../shared/context/signal';
import { navigate } from '../../../shared/context/router';
import {
  createInvitation,
  getForm,
  listForms,
  listInvitations,
  resendInvitationOtp,
} from '../../../shared/core/api/proveedor';
import type { FormSummary, FormTree } from '../../../shared/core/api/types';
import { describeApiError } from '../../../shared/methods/api-error';
import { formatDateTime } from '../../../shared/methods/format-date';
import {
  INVITATION_COLUMNS,
  INVITATION_FILTERS,
  INVITATION_MESSAGES,
  INVITATION_PAGE_SIZE,
  INVITATIONS_LIMIT,
} from './constants';
import {
  buildCreateInvitationPayload,
  buildInvitationFields,
  buildPublicFormUrl,
  defaultFormIdFromForms,
  mapInvitationRow,
  resultFromCreated,
  resultFromResend,
} from './methods';
import type {
  InvitationActionDetail,
  InvitationModalMode,
  InvitationOtpResult,
  InvitationRow,
} from './types';

export class InvitationsPage extends LitElement {
  static properties = {
    rows: { state: true },
    forms: { state: true },
    loading: { state: true },
    error: { state: true },
    status: { state: true },
    modalMode: { state: true },
    modalError: { state: true },
    submitting: { state: true },
    result: { state: true },
    resultMessage: { state: true },
    previewForm: { state: true },
    previewLoading: { state: true },
    previewError: { state: true },
  };

  rows: InvitationRow[] = [];
  forms: FormSummary[] = [];
  loading = true;
  error = '';
  status = '';
  modalMode: InvitationModalMode = null;
  modalError = '';
  submitting = false;
  result: InvitationOtpResult | null = null;
  resultMessage = '';
  previewForm: FormTree | null = null;
  previewLoading = false;
  previewError = '';

  #formSignal: Signal<FormValues> = createSignal<FormValues>({});
  #modalFormId = '';
  #previewToken = 0;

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
      const [forms, invitations] = await Promise.all([
        listForms(),
        listInvitations({ limit: INVITATIONS_LIMIT }),
      ]);
      this.forms = forms;
      this.rows = invitations.map((item) => mapInvitationRow(item, forms));
    } catch (error) {
      this.error = describeApiError(error, INVITATION_MESSAGES.loadError);
    } finally {
      this.loading = false;
    }
  }

  async #loadPreview(formId: string) {
    const token = ++this.#previewToken;
    this.previewForm = null;
    this.previewError = '';
    if (!formId) {
      this.previewLoading = false;
      return;
    }
    this.previewLoading = true;
    try {
      const tree = await getForm(formId);
      if (token !== this.#previewToken) return;
      this.previewForm = tree;
    } catch (error) {
      if (token !== this.#previewToken) return;
      this.previewError = describeApiError(error, INVITATION_MESSAGES.previewError);
    } finally {
      if (token === this.#previewToken) this.previewLoading = false;
    }
  }

  async #openCreate() {
    this.modalMode = 'create';
    this.modalError = '';
    this.result = null;
    this.resultMessage = '';
    const { defaultValues } = buildInvitationFields(this.forms);
    this.#formSignal.set(defaultValues);
    this.#modalFormId = String(defaultValues.typeForm ?? '');
    await this.#loadPreview(this.#modalFormId);
  }

  async #openResult(result: InvitationOtpResult) {
    this.result = result;
    this.resultMessage = '';
    this.modalError = '';
    this.modalMode = 'result';
  }

  #closeModal = () => {
    this.modalMode = null;
    this.modalError = '';
    this.result = null;
    this.resultMessage = '';
    this.previewForm = null;
    this.previewError = '';
    this.previewLoading = false;
    this.#previewToken += 1;
  };

  #onFormChange = (event: Event) => {
    if (this.modalError) this.modalError = '';
    const { values } = (event as CustomEvent<{ values: FormValues }>).detail;
    const formId = String(values.typeForm ?? '');
    if (formId !== this.#modalFormId) {
      this.#modalFormId = formId;
      void this.#loadPreview(formId);
    }
  };

  #onRowAction = (event: Event) => {
    const { action, row } = (event as CustomEvent<InvitationActionDetail>).detail;
    if (action === 'view') {
      navigate(`/invitations/${row.id}`);
    } else {
      void this.#regenerateOtp(row);
    }
  };

  async #regenerateOtp(row: InvitationRow) {
    try {
      const response = await resendInvitationOtp(row.id);
      await this.#openResult(resultFromResend(response));
      this.status = `OTP regenerado para ${row.clientLabel}.`;
    } catch (error) {
      this.status = describeApiError(error, INVITATION_MESSAGES.otpError);
    }
  }

  #regenerateResultOtp = async () => {
    if (!this.result) return;
    try {
      const response = await resendInvitationOtp(this.result.invitationId);
      this.result = resultFromResend(response);
      this.resultMessage = 'Se generó un código OTP nuevo.';
    } catch (error) {
      this.resultMessage = describeApiError(error, INVITATION_MESSAGES.otpError);
    }
  };

  async #copy(text: string, successMessage: string) {
    try {
      await navigator.clipboard.writeText(text);
      this.resultMessage = successMessage;
    } catch {
      this.resultMessage = INVITATION_MESSAGES.copyError;
    }
  }

  #publicUrl(): string {
    if (!this.result) return '';
    return buildPublicFormUrl(window.location.origin, this.result.url);
  }

  #submitModal = async () => {
    if (this.modalMode === 'result') {
      this.#closeModal();
      return;
    }
    if (this.modalMode !== 'create' || this.submitting) return;
    this.modalError = '';

    const parsed = buildCreateInvitationPayload(this.#formSignal.get());
    if (!parsed.ok) {
      this.modalError = parsed.error;
      return;
    }

    this.submitting = true;
    try {
      const created = await createInvitation(parsed.payload);
      this.status = 'Invitación creada.';
      await this.#openResult(resultFromCreated(created));
      try {
        const invitations = await listInvitations({ limit: INVITATIONS_LIMIT });
        this.rows = invitations.map((item) => mapInvitationRow(item, this.forms));
      } catch {
        // La invitación ya se creó; si falla recargar, se puede reintentar con el botón de la lista.
      }
    } catch (error) {
      this.modalError = describeApiError(error, INVITATION_MESSAGES.saveError);
    } finally {
      this.submitting = false;
    }
  };

  protected render() {
    const { fields, defaultValues } = buildInvitationFields(
      this.forms,
      defaultFormIdFromForms(this.forms),
    );
    const isResult = this.modalMode === 'result';
    const createContent = html`
      ${this.modalError
        ? html`<p class="mb-3 text-sm text-accent" role="alert">${this.modalError}</p>`
        : nothing}
      <form-template
        .fields=${fields}
        .signal=${this.#formSignal}
        @form-change=${this.#onFormChange}
        @form-submit=${(event: Event) => {
          event.preventDefault();
          void this.#submitModal();
        }}
      ></form-template>
      <section class="mt-5 border-t border-line pt-4">
        <h3 class="mb-2 text-sm font-bold text-fg">Vista previa del formulario</h3>
        ${this.previewLoading
          ? html`<p class="text-xs text-muted" role="status">Cargando vista previa…</p>`
          : nothing}
        ${this.previewError
          ? html`<p class="text-xs text-accent" role="alert">${this.previewError}</p>`
          : nothing}
        ${this.previewForm
          ? html`<form-preview .form=${this.previewForm}></form-preview>`
          : nothing}
      </section>
    `;

    const resultContent = this.result
      ? html`
          <div class="space-y-4">
            <div>
              <p class="text-xs text-muted">Enlace público</p>
              <div class="mt-1 flex flex-wrap items-center gap-2">
                <code class="min-w-0 flex-1 break-all border border-line bg-base px-2 py-1 text-xs text-fg">
                  ${this.#publicUrl()}
                </code>
                <button
                  type="button"
                  class="btn text-xs"
                  @click=${() => void this.#copy(this.#publicUrl(), 'Enlace copiado.')}
                >
                  Copiar enlace
                </button>
              </div>
            </div>
            <div>
              <p class="text-xs text-muted">Código OTP</p>
              <div class="mt-1 flex flex-wrap items-center gap-2">
                <code class="border border-line bg-base px-3 py-1 text-xl font-bold tracking-widest text-fg">
                  ${this.result.otp}
                </code>
                <button
                  type="button"
                  class="btn text-xs"
                  @click=${() => void this.#copy(this.result!.otp, 'Código copiado.')}
                >
                  Copiar código
                </button>
              </div>
            </div>
            <p class="text-xs text-muted">
              Vence: ${formatDateTime(this.result.expiresAt)}
            </p>
            ${this.resultMessage
              ? html`<p class="text-sm text-muted" role="status">${this.resultMessage}</p>`
              : nothing}
            <button
              type="button"
              class="btn text-xs"
              @click=${() => void this.#regenerateResultOtp()}
            >
              Regenerar OTP
            </button>
          </div>
        `
      : nothing;

    return html`
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 class="text-2xl font-bold text-fg">Invitaciones</h1>
          <p class="mt-2 text-muted">Crea invitaciones para clientes y comparte el enlace y el código.</p>
        </div>
        <button type="button" class="btn btn-accent text-sm" @click=${() => void this.#openCreate()}>
          Crear invitación
        </button>
      </div>

      ${this.loading
        ? html`<p class="mt-6 text-sm text-muted" role="status">Cargando invitaciones…</p>`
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
                label="Lista de invitaciones"
                .columns=${INVITATION_COLUMNS}
                .rows=${this.rows}
                .filters=${INVITATION_FILTERS}
                page-size=${INVITATION_PAGE_SIZE}
                min-width="56rem"
                empty-message="No hay invitaciones creadas."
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
        title=${isResult ? 'Invitación creada' : 'Crear invitación'}
        submit-label=${isResult ? 'Cerrar' : this.submitting ? 'Creando…' : 'Crear'}
        cancel-label="Cancelar"
        ?submit-disabled=${this.submitting}
        ?hide-cancel=${isResult}
        .content=${isResult ? resultContent : createContent}
        .onSubmit=${() => void this.#submitModal()}
        .onCancel=${this.#closeModal}
      ></modal-template>
    `;
  }
}

customElements.define('invitations-page', InvitationsPage);

declare global {
  interface HTMLElementTagNameMap {
    'invitations-page': InvitationsPage;
  }
}
