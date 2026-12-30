import { LitElement, html, nothing } from 'lit';
import { auth, homePathForRole } from '../../../shared/context/auth';
import { navigate } from '../../../shared/context/router';
import type { Unsubscribe } from '../../../shared/context/signal';
import type { CompanyRef } from '../../../shared/core/api/types';

export class SelectCompanyPage extends LitElement {
  static properties = {
    companies: { state: true },
    userName: { state: true },
    error: { state: true },
  };

  companies: CompanyRef[] = [];
  userName = '';
  error = '';
  #unsubscribe?: Unsubscribe;

  // Render in light DOM so Tailwind classes and theme tokens apply.
  protected createRenderRoot(): HTMLElement {
    return this;
  }

  connectedCallback() {
    super.connectedCallback();
    this.#applyAuth();
    this.#unsubscribe = auth.subscribe(() => this.#applyAuth());
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.#unsubscribe?.();
    this.#unsubscribe = undefined;
  }

  #applyAuth() {
    const state = auth.get();
    this.companies = state.companies;
    const user = state.user;
    this.userName = user ? `${user.name} ${user.lastName}`.trim() || user.email : '';
  }

  #select(company: CompanyRef) {
    try {
      auth.selectCompany(company.id);
      navigate(homePathForRole(auth.get().user?.Rol));
    } catch (error) {
      this.error = error instanceof Error ? error.message : 'No se pudo seleccionar la empresa.';
    }
  }

  protected render() {
    return html`
      <main class="flex min-h-[70vh] items-center justify-center px-2 py-6">
        <section class="w-full max-w-[30rem] border border-line bg-surface p-6">
          <h1 class="text-xl font-bold text-fg">Selecciona una empresa</h1>
          <p class="mt-2 text-sm text-muted">
            ${this.userName ? `${this.userName}, elige` : 'Elige'} la empresa con la que vas a trabajar.
          </p>

          ${this.companies.length === 0
            ? html`<p class="mt-4 text-sm text-accent" role="alert">
                No tienes empresas activas disponibles.
              </p>`
            : html`
                <ul class="mt-5 space-y-2">
                  ${this.companies.map(
                    (company) => html`
                      <li>
                        <button
                          type="button"
                          class="btn flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm"
                          @click=${() => this.#select(company)}
                        >
                          <span class="truncate font-bold">${company.name}</span>
                          <span class="shrink-0 text-xs text-muted">${company.slug}</span>
                        </button>
                      </li>
                    `,
                  )}
                </ul>
              `}

          ${this.error
            ? html`<p class="mt-4 text-sm text-accent" role="alert">${this.error}</p>`
            : nothing}
        </section>
      </main>
    `;
  }
}

customElements.define('select-company-page', SelectCompanyPage);

declare global {
  interface HTMLElementTagNameMap {
    'select-company-page': SelectCompanyPage;
  }
}
