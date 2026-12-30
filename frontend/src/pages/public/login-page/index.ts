import { LitElement, html, nothing } from 'lit';
import '../../../components/forms/form-template';
import type { FormValues } from '../../../components/forms/form.types';
import { login } from '../../../shared/core/api/general';
import { ApiError } from '../../../shared/core/api/config';
import { auth } from '../../../shared/context/auth';
import { navigate } from '../../../shared/context/router';
import { LOGIN_FIELDS, LOGIN_SUBMIT_LABEL } from './constants';
import { validateLogin } from './methods';

export class LoginPage extends LitElement {
  static properties = {
    error: { state: true },
    submitting: { state: true },
  };

  error = '';
  submitting = false;

  // Render in light DOM so Tailwind classes and theme tokens apply.
  protected createRenderRoot(): HTMLElement {
    return this;
  }

  protected render() {
    return html`
      <main class="flex min-h-screen items-center justify-center px-6 py-10 ">
        <section class="w-full max-w-[24rem] border border-line bg-surface p-6">
          <form-template
            .fields=${LOGIN_FIELDS}
            submit-label=${this.submitting ? 'Entrando…' : LOGIN_SUBMIT_LABEL}
            @form-submit=${this.#onSubmit}
            @form-change=${() => {
              this.error = '';
            }}
          ></form-template>
          ${this.error
            ? html`<p class="mt-3 text-sm text-accent" role="alert">
                ${this.error}
              </p>`
            : nothing}
          <a
            class="mt-4 inline-block text-sm text-muted underline hover:text-accent"
            href="/recoverPassword"
          >
            ¿Olvidaste tu contraseña?
          </a>
        </section>
      </main>
    `;
  }

  #onSubmit = async (event: Event) => {
    if (this.submitting) return;
    const { values } = (event as CustomEvent<{ values: FormValues }>).detail;
    const result = validateLogin(values);

    if (!result.ok) {
      this.error = result.error;
      return;
    }

    this.submitting = true;
    this.error = '';

    try {
      const response = await login(result.values);
      auth.signIn(response.token, response.user);
      if (auth.needsCompanySelection()) {
        navigate('/select-company');
      } else {
        navigate('/');
      }
    } catch (error) {
      this.error =
        error instanceof ApiError ? error.message : 'No se pudo iniciar sesión.';
    } finally {
      this.submitting = false;
    }
  };
}

customElements.define('login-page', LoginPage);

declare global {
  interface HTMLElementTagNameMap {
    'login-page': LoginPage;
  }
}
