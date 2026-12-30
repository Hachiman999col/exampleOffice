import { LitElement, html, nothing } from 'lit';
import '../../../components/table';
import { navigate } from '../../../shared/context/router';
import { listMyInvitations } from '../../../shared/core/api/cliente';
import { describeApiError } from '../../../shared/methods/api-error';
import {
  MY_INVITATION_COLUMNS,
  MY_INVITATION_FILTERS,
  MY_INVITATIONS_LIMIT,
  MY_INVITATIONS_MESSAGES,
  MY_INVITATIONS_PAGE_SIZE,
} from './constants';
import { mapMyInvitationRow } from './methods';
import type { MyInvitationRow } from './types';

export class MyInvitationsPage extends LitElement {
  static properties = {
    rows: { state: true },
    loading: { state: true },
    error: { state: true },
  };

  rows: MyInvitationRow[] = [];
  loading = true;
  error = '';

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
      const invitations = await listMyInvitations({ limit: MY_INVITATIONS_LIMIT });
      this.rows = invitations.map(mapMyInvitationRow);
    } catch (error) {
      this.error = describeApiError(error, MY_INVITATIONS_MESSAGES.loadError);
    } finally {
      this.loading = false;
    }
  }

  #onRowAction = (event: Event) => {
    const { action, row } = (event as CustomEvent<{ action: string; row: MyInvitationRow }>).detail;
    if (action === 'view') navigate(`/my-invitations/${row.id}`);
  };

  protected render() {
    return html`
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 class="text-2xl font-bold text-fg">Mis invitaciones</h1>
          <p class="mt-2 text-muted">Consulta tus invitaciones y el estado de tu formulario.</p>
        </div>
        <button type="button" class="btn text-sm" @click=${() => void this.#load()}>
          Actualizar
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
                label="Mis invitaciones"
                .columns=${MY_INVITATION_COLUMNS}
                .rows=${this.rows}
                .filters=${MY_INVITATION_FILTERS}
                page-size=${MY_INVITATIONS_PAGE_SIZE}
                min-width="48rem"
                empty-message="No tienes invitaciones asignadas."
                @row-action=${this.#onRowAction}
              ></data-table>
            </div>
          `
        : nothing}
    `;
  }
}

customElements.define('my-invitations-page', MyInvitationsPage);

declare global {
  interface HTMLElementTagNameMap {
    'my-invitations-page': MyInvitationsPage;
  }
}
