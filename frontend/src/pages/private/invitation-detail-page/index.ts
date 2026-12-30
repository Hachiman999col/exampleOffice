import { LitElement, html, nothing } from 'lit';
import '../../../components/forms/form-template';
import '../../../components/ui/answers/index';
import { navigate } from '../../../shared/context/router';
import { createSignal, type Signal } from '../../../shared/context/signal';
import { getInvitation, updateAnalysis } from '../../../shared/core/api/proveedor';
import type { FormValues } from '../../../components/forms/form.types';
import type { InvitationDetail } from '../../../shared/core/api/types';
import { renderStatusBadge, analysisStatusLabel } from '../../../shared/methods/status-labels';
import { isUuid } from '../../../shared/validations/uuid';
import { INVITATION_DETAIL_MESSAGES } from './constants';
import {
  analysisDefaultValues,
  analysisErrorMessage,
  answersNotice,
  buildAnalysisFields,
  buildAnalysisPayload,
  canFinishAnalysis,
  invitationErrorMessage,
  invitationMeta,
  isAnalysisFinished,
} from './methods';
import type { AnalysisMode } from './types';

export class InvitationDetailPage extends LitElement {
  static properties = {
    detail: { state: true },
    loading: { state: true },
    error: { state: true },
    retryable: { state: true },
    savingMode: { state: true },
    status: { state: true },
    formError: { state: true },
  };

  routeParams: Record<string, string> = {};
  detail: InvitationDetail | null = null;
  loading = true;
  error = '';
  retryable = false;
  savingMode: AnalysisMode | null = null;
  status = '';
  formError = '';

  #analysisFields = buildAnalysisFields();
  #analysisSignal: Signal<FormValues> = createSignal<FormValues>(analysisDefaultValues(null));

  // Render in light DOM so Tailwind classes and theme tokens apply.
  protected createRenderRoot(): HTMLElement {
    return this;
  }

  connectedCallback() {
    super.connectedCallback();
    void this.#load();
  }

  async #load() {
    const id = this.routeParams.id ?? '';
    this.error = '';

    if (!isUuid(id)) {
      this.loading = false;
      this.detail = null;
      this.retryable = false;
      this.error = INVITATION_DETAIL_MESSAGES.invalidId;
      return;
    }

    this.loading = true;
    this.retryable = true;
    try {
      const detail = await getInvitation(id);
      this.detail = detail;
      this.#analysisSignal.set(analysisDefaultValues(detail.analysis));
      this.formError = '';
      this.status = '';
    } catch (error) {
      this.detail = null;
      this.error = invitationErrorMessage(error);
    } finally {
      this.loading = false;
    }
  }

  async #updateAnalysis(mode: AnalysisMode) {
    if (!this.detail?.analysis || this.savingMode) return;
    const parsed = buildAnalysisPayload(this.#analysisSignal.get(), mode);
    if (!parsed.ok) {
      this.formError = parsed.error;
      return;
    }

    const analysisId = this.detail.analysis.id;
    this.savingMode = mode;
    this.formError = '';
    this.status = '';
    try {
      const updated = await updateAnalysis(analysisId, parsed.payload);
      if (!this.detail) return;
      this.detail = { ...this.detail, analysis: updated };
      this.#analysisSignal.set(analysisDefaultValues(updated));
      this.status =
        mode === 'finish'
          ? INVITATION_DETAIL_MESSAGES.finished
          : INVITATION_DETAIL_MESSAGES.saved;
    } catch (error) {
      this.formError = analysisErrorMessage(error);
    } finally {
      this.savingMode = null;
    }
  }

  #renderAnalysisPanel() {
    const detail = this.detail;
    if (!detail) return nothing;
    const analysis = detail.analysis;
    const busy = this.savingMode !== null;
    const finished = isAnalysisFinished(analysis);
    const canFinish = canFinishAnalysis(detail);

    return html`
      <section class="border border-line bg-surface p-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 class="text-lg font-bold text-fg">${INVITATION_DETAIL_MESSAGES.analysisTitle}</h2>
          ${analysis
            ? renderStatusBadge(analysisStatusLabel(analysis.status), analysis.status)
            : nothing}
        </div>

        ${!analysis
          ? html`<p class="mt-3 text-sm text-muted">${INVITATION_DETAIL_MESSAGES.noAnalysis}</p>`
          : finished
            ? html`
                <p class="mt-2 text-sm text-muted" role="status">
                  ${this.status || INVITATION_DETAIL_MESSAGES.closedTitle}
                </p>
                <dl class="mt-4 space-y-3 text-sm">
                  <div class="flex flex-col gap-0.5">
                    <dt class="text-xs text-muted">Tema</dt>
                    <dd class="break-words text-fg">${analysis.theme || '—'}</dd>
                  </div>
                  <div class="flex flex-col gap-0.5">
                    <dt class="text-xs text-muted">Observación</dt>
                    <dd class="whitespace-pre-wrap break-words text-fg">
                      ${analysis.observation || '—'}
                    </dd>
                  </div>
                  <div class="flex flex-col gap-0.5">
                    <dt class="text-xs text-muted">Transporte pagado</dt>
                    <dd class="text-fg">${analysis.paidTransport ? 'Sí' : 'No'}</dd>
                  </div>
                </dl>
              `
            : html`
                ${detail.answers?.formStatus !== 'finish'
                  ? html`<p class="mt-2 text-xs text-muted">${INVITATION_DETAIL_MESSAGES.finishHint}</p>`
                  : nothing}
                <div class="mt-4">
                  <form-template
                    .fields=${this.#analysisFields}
                    .signal=${this.#analysisSignal}
                    @form-change=${() => {
                      if (this.formError) this.formError = '';
                      if (this.status) this.status = '';
                    }}
                    @form-submit=${(event: Event) => {
                      event.preventDefault();
                      void this.#updateAnalysis('save');
                    }}
                  ></form-template>
                </div>
                ${this.formError
                  ? html`<p class="mt-3 text-sm text-accent" role="alert">${this.formError}</p>`
                  : nothing}
                ${this.status
                  ? html`<p class="mt-3 text-sm text-muted" role="status">${this.status}</p>`
                  : nothing}
                <div class="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    class="btn text-sm"
                    ?disabled=${busy}
                    @click=${() => void this.#updateAnalysis('save')}
                  >
                    ${this.savingMode === 'save'
                      ? INVITATION_DETAIL_MESSAGES.savingLabel
                      : INVITATION_DETAIL_MESSAGES.saveLabel}
                  </button>
                  <button
                    type="button"
                    class="btn btn-accent text-sm"
                    ?disabled=${busy || !canFinish}
                    @click=${() => void this.#updateAnalysis('finish')}
                  >
                    ${this.savingMode === 'finish'
                      ? INVITATION_DETAIL_MESSAGES.finishingLabel
                      : INVITATION_DETAIL_MESSAGES.finishLabel}
                  </button>
                </div>
              `}
      </section>
    `;
  }

  protected render() {
    return html`
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 class="text-2xl font-bold text-fg">Detalle de invitación</h1>
          <p class="mt-2 text-muted">Revisa las respuestas del cliente y completa el análisis.</p>
        </div>
        <button
          type="button"
          class="btn text-sm"
          @click=${() => navigate('/invitations')}
        >
          Volver
        </button>
      </div>

      ${this.loading
        ? html`<p class="mt-6 text-sm text-muted" role="status">
            ${INVITATION_DETAIL_MESSAGES.loading}
          </p>`
        : nothing}
      ${this.error
        ? html`
            <div class="mt-6 flex flex-wrap items-center gap-3">
              <p class="text-sm text-accent" role="alert">${this.error}</p>
              ${this.retryable
                ? html`<button type="button" class="btn text-xs" @click=${() => void this.#load()}>
                    Reintentar
                  </button>`
                : nothing}
            </div>
          `
        : nothing}

      ${!this.loading && !this.error && this.detail
        ? html`
            <section class="mt-6 border border-line bg-surface p-4">
              <dl class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                ${invitationMeta(this.detail).map(
                  (item) => html`
                    <div class="flex flex-col gap-0.5">
                      <dt class="text-xs text-muted">${item.label}</dt>
                      <dd class="break-words text-sm text-fg">${item.value}</dd>
                    </div>
                  `,
                )}
              </dl>
            </section>

            <div class="mt-6 grid gap-6 xl:grid-cols-[1.5fr_1fr]">
              <section class="min-w-0 space-y-3">
                <div>
                  <h2 class="text-lg font-bold text-fg">${INVITATION_DETAIL_MESSAGES.answersTitle}</h2>
                  <p class="mt-1 text-sm text-muted">${answersNotice(this.detail)}</p>
                </div>
                <invitation-answers
                  .form=${this.detail.form}
                  .answers=${this.detail.answers}
                ></invitation-answers>
              </section>
              <aside class="min-w-0">${this.#renderAnalysisPanel()}</aside>
            </div>
          `
        : nothing}
    `;
  }
}

customElements.define('invitation-detail-page', InvitationDetailPage);

declare global {
  interface HTMLElementTagNameMap {
    'invitation-detail-page': InvitationDetailPage;
  }
}
