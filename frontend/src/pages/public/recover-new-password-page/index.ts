import { LitElement, html, nothing } from 'lit';
import '../../../components/forms/form-template';
import '../../../components/ui/password-strength-meter';
import type { FormValues } from '../../../components/forms/form.types';
import { resetPassword } from '../../../shared/mocks/password-recovery';
import { isUuid } from '../../../shared/validations/uuid';
import {
  NEW_PASSWORD_FIELDS,
  NEW_PASSWORD_MESSAGES,
  NEW_PASSWORD_SUBMIT_LABEL,
} from './constants';
import { validateNewPassword } from './methods';

export class RecoverNewPasswordPage extends LitElement {
  static properties = {
    error: { state: true },
    password: { state: true },
    done: { state: true },
  };

  routeParams: Record<string, string> = {};
  error = '';
  password = '';
  done = false;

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
            <h2 class="text-2xl font-bold text-fg">${NEW_PASSWORD_MESSAGES.invalidLink}</h2>
            <p class="mt-2 text-sm text-muted" role="alert">
              ${NEW_PASSWORD_MESSAGES.invalidLinkDetail}
            </p>
            <a class="mt-4 inline-block text-sm text-accent underline" href="/recoverPassword">
              Solicitar un código nuevo
            </a>
          </section>
        </main>
      `;
    }

    if (this.done) {
      return html`
        <main class="flex min-h-screen items-center justify-center px-6 py-10">
          <section class="w-full max-w-[24rem] border border-line bg-surface p-6">
            <h2 class="text-2xl font-bold text-fg">Contraseña actualizada</h2>
            <p class="mt-2 text-sm text-muted">Ya puedes iniciar sesión con tu nueva contraseña.</p>
            <a class="mt-4 inline-block text-sm text-accent underline" href="/login">
              Ir a iniciar sesión
            </a>
          </section>
        </main>
      `;
    }

    return html`
      <main class="flex min-h-screen items-center justify-center px-6 py-10">
        <section class="w-full max-w-[24rem] border border-line bg-surface p-6">
          <form-template
            .fields=${NEW_PASSWORD_FIELDS}
            submit-label=${NEW_PASSWORD_SUBMIT_LABEL}
            @form-submit=${(event: Event) => this.#onSubmit(event, uuid)}
            @form-change=${(event: Event) => {
              const { values } = (event as CustomEvent<{ values: FormValues }>).detail;
              this.error = '';
              this.password = String(values.newPassword ?? '');
            }}
          ></form-template>
          <div class="mt-3">
            <password-strength-meter .password=${this.password}></password-strength-meter>
          </div>
          <p class="mt-2 text-xs text-muted">
            Usa al menos 8 caracteres con mayúsculas, minúsculas, números y símbolos.
          </p>
          ${this.error
            ? html`<p class="mt-3 text-sm text-accent" role="alert">${this.error}</p>`
            : nothing}
          <a
            class="mt-4 inline-block text-sm text-muted underline hover:text-accent"
            href="/login"
          >
            Volver a iniciar sesión
          </a>
        </section>
      </main>
    `;
  }

  #onSubmit = (event: Event, uuid: string) => {
    const { values } = (event as CustomEvent<{ values: FormValues }>).detail;
    const result = validateNewPassword(values);

    if (!result.ok) {
      this.error = result.error;
      return;
    }

    resetPassword(uuid, result.password);
    this.password = '';
    this.error = '';
    this.done = true;
  };
}

customElements.define('recover-new-password-page', RecoverNewPasswordPage);

declare global {
  interface HTMLElementTagNameMap {
    'recover-new-password-page': RecoverNewPasswordPage;
  }
}
