import { LitElement, html, nothing } from 'lit';
import '../../../components/table';
import { navigate } from '../../../shared/context/router';
import { listAnalysis } from '../../../shared/core/api/proveedor';
import { describeApiError } from '../../../shared/methods/api-error';
import {
  ANALYSIS_COLUMNS,
  ANALYSIS_FILTERS,
  ANALYSIS_LIMIT,
  ANALYSIS_MESSAGES,
  ANALYSIS_PAGE_SIZE,
} from './constants';
import { mapAnalysisRow } from './methods';
import type { AnalysisRow } from './types';

export class AnalysisPage extends LitElement {
  static properties = {
    rows: { state: true },
    loading: { state: true },
    error: { state: true },
  };

  rows: AnalysisRow[] = [];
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
      const analysis = await listAnalysis({ limit: ANALYSIS_LIMIT });
      this.rows = analysis.map(mapAnalysisRow);
    } catch (error) {
      this.error = describeApiError(error, ANALYSIS_MESSAGES.loadError);
    } finally {
      this.loading = false;
    }
  }

  #onRowAction = (event: Event) => {
    const { action, row } = (event as CustomEvent<{ action: string; row: AnalysisRow }>).detail;
    if (action === 'view') navigate(`/invitations/${row.uuidInvitacion}`);
  };

  protected render() {
    return html`
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 class="text-2xl font-bold text-fg">Análisis</h1>
          <p class="mt-2 text-muted">Análisis de las invitaciones del equipo.</p>
        </div>
        <button type="button" class="btn text-sm" @click=${() => void this.#load()}>
          Actualizar
        </button>
      </div>

      ${this.loading
        ? html`<p class="mt-6 text-sm text-muted" role="status">Cargando análisis…</p>`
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
                label="Análisis"
                .columns=${ANALYSIS_COLUMNS}
                .rows=${this.rows}
                .filters=${ANALYSIS_FILTERS}
                page-size=${ANALYSIS_PAGE_SIZE}
                min-width="52rem"
                empty-message="No hay análisis registrados."
                @row-action=${this.#onRowAction}
              ></data-table>
            </div>
          `
        : nothing}
    `;
  }
}

customElements.define('analysis-page', AnalysisPage);

declare global {
  interface HTMLElementTagNameMap {
    'analysis-page': AnalysisPage;
  }
}
