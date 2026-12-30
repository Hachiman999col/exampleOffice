import { LitElement, html, nothing } from 'lit';
import '../../../components/forms/otp-input';
import type { OtpInput } from '../../../components/forms/otp-input';
import { navigate } from '../../../shared/context/router';
import { MOCK_OTP_CODE } from '../../../shared/mocks/password-recovery';
import { isUuid } from '../../../shared/validations/uuid';
import { RECOVER_OTP_MESSAGES } from './constants';
import { validateRecoverOtp } from './methods';

export class RecoverOtpPage extends LitElement {
  static properties = {
    error: { state: true },
  };

  routeParams: Record<string, string> = {};
  error = '';

  // Render in light DOM so Tailwind classes and theme tokens apply.
  protected createRenderRoot(): HTMLElement {
    return this;
  }

  protected render() {
    const uuid = this.routeParams.uuid ?? '';

    if (!isUuid(uuid)) {
      return html`
        <main class="flex min-h-screen items-center justify-center px-6 py-10">
          <section class="w-full max-w-[24rem] border border-line bg-surface p-6">
            <h2 class="text-2xl font-bold text-fg">${RECOVER_OTP_MESSAGES.invalidLink}</h2>
            <p class="mt-2 text-sm text-muted" role="alert">
              ${RECOVER_OTP_MESSAGES.invalidLinkDetail}
            </p>
            <a class="mt-4 inline-block text-sm text-accent underline" href="/recoverPassword">
              Solicitar un código nuevo
            </a>
          </section>
        </main>
      `;
    }

    return html`
      <main class="flex min-h-screen items-center justify-center px-6 py-10">
        <section class="w-full max-w-[24rem] border border-line bg-surface p-6">
          <form class="space-y-5" novalidate @submit=${(event: Event) => this.#onSubmit(event, uuid)}>
            <h2 class="text-2xl font-bold text-fg">Verifica tu código</h2>
            <div class="flex flex-col gap-1.5">
              <span class="text-sm text-muted">Código de verificación</span>
              <otp-input
                @otp-change=${() => {
                  this.error = '';
                }}
              ></otp-input>
              <p class="text-xs text-muted">
                Escribe el código de 6 dígitos. Código de prueba: ${MOCK_OTP_CODE}.
              </p>
            </div>
            <button type="submit" class="btn btn-accent text-sm">Verificar código</button>
          </form>
          ${this.error
            ? html`<p class="mt-3 text-sm text-accent" role="alert">${this.error}</p>`
            : nothing}
          <a
            class="mt-4 inline-block text-sm text-muted underline hover:text-accent"
            href="/recoverPassword"
          >
            Usar otro correo
          </a>
        </section>
      </main>
    `;
  }

  #onSubmit = (event: Event, uuid: string) => {
    event.preventDefault();
    const code = this.querySelector<OtpInput>('otp-input')?.value ?? '';
    const result = validateRecoverOtp(uuid, code);

    if (!result.ok) {
      this.error = result.error;
      return;
    }

    navigate(`/recoverPassword/${uuid}/newPassword`);
  };
}

customElements.define('recover-otp-page', RecoverOtpPage);

declare global {
  interface HTMLElementTagNameMap {
    'recover-otp-page': RecoverOtpPage;
  }
}
