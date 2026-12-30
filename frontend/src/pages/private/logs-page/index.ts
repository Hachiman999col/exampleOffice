import { LitElement, html, nothing } from 'lit';
import '../../../components/table';
import { listCompanies, listLogs, listUsers } from '../../../shared/core/api/admin';
import { describeApiError } from '../../../shared/methods/api-error';
import { LOG_COLUMNS, LOG_FILTERS, LOG_MESSAGES, LOG_PAGE_SIZE, LOGS_LIMIT } from './constants';
import { buildLogLookups, mapLogRow } from './methods';
import type { LogRow } from './types';

export class LogsPage extends LitElement {
  static properties = {
    rows: { state: true },
    loading: { state: true },
    error: { state: true },
  };

  rows: LogRow[] = [];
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
      const [logs, companies, users] = await Promise.all([
        listLogs({ limit: LOGS_LIMIT }),
        listCompanies({ limit: LOGS_LIMIT }),
        listUsers({ limit: LOGS_LIMIT }),
      ]);
      const { companyNames, userLabels } = buildLogLookups(companies, users);
      this.rows = logs.map((log) => mapLogRow(log, companyNames, userLabels));
    } catch (error) {
      this.error = describeApiError(error, LOG_MESSAGES.loadError);
    } finally {
      this.loading = false;
    }
  }

  protected render() {
    return html`
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 class="text-2xl font-bold text-fg">Logs</h1>
          <p class="mt-2 text-muted">Bitácora de eventos del sistema.</p>
        </div>
        <button type="button" class="btn text-sm" @click=${() => void this.#load()}>
          Actualizar
        </button>
      </div>

      ${this.loading
        ? html`<p class="mt-6 text-sm text-muted" role="status">Cargando bitácora…</p>`
        : nothing}
      ${this.error
        ? html`<p class="mt-6 text-sm text-accent" role="alert">${this.error}</p>`
        : nothing}

      ${!this.loading && !this.error
        ? html`
            <div class="mt-6 min-w-0">
              <data-table
                label="Bitácora de eventos"
                .columns=${LOG_COLUMNS}
                .rows=${this.rows}
                .filters=${LOG_FILTERS}
                page-size=${LOG_PAGE_SIZE}
                min-width="56rem"
                empty-message="No hay eventos registrados."
              ></data-table>
            </div>
          `
        : nothing}
    `;
  }
}

customElements.define('logs-page', LogsPage);

declare global {
  interface HTMLElementTagNameMap {
    'logs-page': LogsPage;
  }
}
