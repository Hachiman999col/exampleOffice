import { LitElement, html, nothing } from 'lit';
import '../../../components/forms/form-template';
import type { FormValues } from '../../../components/forms/form.types';
import { navigate } from '../../../shared/context/router';
import { requestRecovery } from '../../../shared/mocks/password-recovery';
import {
  RECOVER_PASSWORD_FIELDS,
  RECOVER_PASSWORD_SUBMIT_LABEL,
} from './constants';
import { validateRecoverEmail } from './methods';

export class RecoverPasswordPage extends LitElement {
  static properties = {
    error: { state: true },
  };

  error = '';

  // Render in light DOM so Tailwind classes and theme tokens apply.
  protected createRenderRoot(): HTMLElement {
    return this;
  }

  protected render() {
    return html`
      <main class="flex min-h-screen items-center justify-center px-6 py-10">
        <section class="w-full max-w-[24rem] border border-line bg-surface p-6">
          <form-template
            .fields=${RECOVER_PASSWORD_FIELDS}
            submit-label=${RECOVER_PASSWORD_SUBMIT_LABEL}
            @form-submit=${this.#onSubmit}
            @form-change=${() => {
              this.error = '';
            }}
          ></form-template>
          <p class="mt-3 text-xs text-muted">
            Escribe tu correo y te enviaremos un código de 6 dígitos.
          </p>
          ${this.error
            ? html`<p class="mt-3 text-sm text-accent" role="alert">${this.error}</p>`
            : nothing}
          <a class="mt-4 inline-block text-sm text-muted underline hover:text-accent" href="/login">
            Volver a iniciar sesión
          </a>
        </section>
      </main>
    `;
  }

  #onSubmit = (event: Event) => {
    const { values } = (event as CustomEvent<{ values: FormValues }>).detail;
    const result = validateRecoverEmail(values);

    if (!result.ok) {
      this.error = result.error;
      return;
    }

    const { uuid } = requestRecovery(result.email);
    navigate(`/recoverPassword/${uuid}`);
  };
}

customElements.define('recover-password-page', RecoverPasswordPage);

declare global {
  interface HTMLElementTagNameMap {
    'recover-password-page': RecoverPasswordPage;
  }
}
