import { LitElement, html, nothing } from 'lit';
import '../../../components/ui/cards/index';
import '../../../components/forms/otp-input';
import type { OtpInput } from '../../../components/forms/otp-input';
import { navigate } from '../../../shared/context/router';
import { requestFormOtp, verifyFormOtp } from '../../../shared/core/api/general';
import { formatDateTime } from '../../../shared/methods/format-date';
import { isUuid } from '../../../shared/validations/uuid';
import { FORM_OTP_MESSAGES } from './constants';
import { formOtpError, validateFormOtpCode } from './methods';

export class FormOtpPage extends LitElement {
  static properties = {
    error: { state: true },
    info: { state: true },
    devCode: { state: true },
    expiresAt: { state: true },
    sending: { state: true },
    verifying: { state: true },
  };

  routeParams: Record<string, string> = {};
  error = '';
  info = '';
  devCode = '';
  expiresAt = '';
  sending = false;
  verifying = false;

  // Render in light DOM so Tailwind classes and theme tokens apply.
  protected createRenderRoot(): HTMLElement {
    return this;
  }

  connectedCallback() {
    super.connectedCallback();
    const uuid = this.routeParams.uuid ?? '';
    if (isUuid(uuid)) void this.#requestOtp(uuid);
  }

  async #requestOtp(uuid: string) {
    if (this.sending) return;
    this.sending = true;
    this.error = '';
    this.info = '';
    try {
      const response = await requestFormOtp(uuid);
      this.devCode = response.otp ?? '';
      this.expiresAt = response.expiresAt ?? '';
      this.info = response.otp
        ? 'Código generado para esta invitación.'
        : 'Código enviado al cliente.';
    } catch (error) {
      this.error = formOtpError(error);
    } finally {
      this.sending = false;
    }
  }

  protected render() {
    const uuid = this.routeParams.uuid ?? '';

    if (!isUuid(uuid)) {
      return html`
        <main class="flex min-h-screen items-center justify-center px-6 py-10">
          <form-card
            title=${FORM_OTP_MESSAGES.invalidLink}
            class="block w-full max-w-[30rem]"
            .content=${html`
              <p class="text-sm text-muted" role="alert">${FORM_OTP_MESSAGES.invalidLinkDetail}</p>
            `}
          ></form-card>
        </main>
      `;
    }

    return html`
      <main class="flex min-h-screen items-center justify-center px-6 py-10">
        <form-card
          title="Acceso al formulario"
          class="block w-full max-w-[30rem]"
          .content=${html`
            <form class="space-y-5" novalidate @submit=${(event: Event) => this.#onSubmit(event, uuid)}>
              <p class="text-sm text-muted">
                Escribe el código de 6 dígitos para abrir el formulario.
              </p>
              <div class="flex flex-col gap-1.5">
                <span class="text-sm text-muted">Código de verificación</span>
                <otp-input
                  @otp-change=${() => {
                    this.error = '';
                  }}
                ></otp-input>
                ${this.info
                  ? html`<p class="text-xs text-muted" role="status">${this.info}</p>`
                  : nothing}
                ${this.devCode
                  ? html`<p class="text-xs text-muted">
                      Código de desarrollo: <strong class="text-fg">${this.devCode}</strong>
                    </p>`
                  : nothing}
                ${this.expiresAt
                  ? html`<p class="text-xs text-muted">
                      Vence: ${formatDateTime(this.expiresAt)}
                    </p>`
                  : nothing}
              </div>
              <div class="flex flex-wrap gap-2">
                <button
                  type="submit"
                  class="btn btn-accent flex-1 text-sm"
                  ?disabled=${this.verifying}
                >
                  ${this.verifying ? 'Validando…' : 'Continuar'}
                </button>
                <button
                  type="button"
                  class="btn text-sm"
                  ?disabled=${this.sending}
                  @click=${() => void this.#requestOtp(uuid)}
                >
                  ${this.sending ? 'Enviando…' : 'Reenviar código'}
                </button>
              </div>
            </form>
            ${this.error
              ? html`<p class="mt-3 text-sm text-accent" role="alert">${this.error}</p>`
              : nothing}
          `}
        ></form-card>
      </main>
    `;
  }

  #onSubmit = async (event: Event, uuid: string) => {
    event.preventDefault();
    if (this.verifying) return;
    const code = this.querySelector<OtpInput>('otp-input')?.value ?? '';
    const result = validateFormOtpCode(code);

    if (!result.ok) {
      this.error = result.error;
      return;
    }

    this.verifying = true;
    this.error = '';
    try {
      await verifyFormOtp(uuid, code);
      navigate(`/form/${uuid}/complete`);
    } catch (error) {
      this.error = formOtpError(error);
    } finally {
      this.verifying = false;
    }
  };
}

customElements.define('form-otp-page', FormOtpPage);

declare global {
  interface HTMLElementTagNameMap {
    'form-otp-page': FormOtpPage;
  }
}
