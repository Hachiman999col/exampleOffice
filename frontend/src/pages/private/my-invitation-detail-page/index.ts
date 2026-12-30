import { LitElement, html, nothing } from 'lit';
import '../../../components/ui/answers/index';
import { navigate } from '../../../shared/context/router';
import { getMyInvitation } from '../../../shared/core/api/cliente';
import type { InvitationDetail } from '../../../shared/core/api/types';
import { isUuid } from '../../../shared/validations/uuid';
import { MY_INVITATION_DETAIL_MESSAGES } from './constants';
import { answersNotice, detailErrorMessage, invitationMeta } from './methods';

export class MyInvitationDetailPage extends LitElement {
  static properties = {
    detail: { state: true },
    loading: { state: true },
    error: { state: true },
    retryable: { state: true },
  };

  routeParams: Record<string, string> = {};
  detail: InvitationDetail | null = null;
  loading = true;
  error = '';
  retryable = false;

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
      this.error = MY_INVITATION_DETAIL_MESSAGES.invalidId;
      return;
    }

    this.loading = true;
    this.retryable = true;
    try {
      this.detail = await getMyInvitation(id);
    } catch (error) {
      this.detail = null;
      this.error = detailErrorMessage(error);
    } finally {
      this.loading = false;
    }
  }

  protected render() {
    return html`
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 class="text-2xl font-bold text-fg">Detalle de invitación</h1>
          <p class="mt-2 text-muted">Consulta la información y las respuestas de tu formulario.</p>
        </div>
        <button
          type="button"
          class="btn text-sm"
          @click=${() => navigate('/my-invitations')}
        >
          Volver
        </button>
      </div>

      ${this.loading
        ? html`<p class="mt-6 text-sm text-muted" role="status">
            ${MY_INVITATION_DETAIL_MESSAGES.loading}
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
              <dl class="grid gap-3 sm:grid-cols-2">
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

            <section class="mt-6 space-y-3">
              <div>
                <h2 class="text-lg font-bold text-fg">${MY_INVITATION_DETAIL_MESSAGES.answersTitle}</h2>
                <p class="mt-1 text-sm text-muted">${answersNotice(this.detail)}</p>
              </div>
              <invitation-answers
                .form=${this.detail.form}
                .answers=${this.detail.answers}
              ></invitation-answers>
            </section>
          `
        : nothing}
    `;
  }
}

customElements.define('my-invitation-detail-page', MyInvitationDetailPage);

declare global {
  interface HTMLElementTagNameMap {
    'my-invitation-detail-page': MyInvitationDetailPage;
  }
}
