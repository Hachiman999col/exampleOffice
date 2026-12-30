import { LitElement, html, nothing } from 'lit';
import chevronDownOutline from 'heroicons/24/outline/chevron-down.svg?raw';
import chevronLeftOutline from 'heroicons/24/outline/chevron-left.svg?raw';
import chevronRightOutline from 'heroicons/24/outline/chevron-right.svg?raw';
import funnelOutline from 'heroicons/24/outline/funnel.svg?raw';
import '../forms/form-template';
import '../ui/icons/index';
import { createSignal, type Signal } from '../../shared/context/signal';
import type { FormValues } from '../forms/form.types';
import type { StickyDirection, TableColumn, TableFilterField } from './types';

const DEFAULT_PAGE_SIZE = 5;
const FILTER_BUTTON_CLASS =
  'btn flex cursor-pointer items-center gap-1.5 py-1 text-xs';
const PAGE_BUTTON_CLASS =
  'flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center border border-line text-muted hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-line disabled:hover:text-muted';

type Row = Record<string, unknown>;

let tableCounter = 0;

export class DataTable extends LitElement {
  static properties = {
    columns: { attribute: false },
    rows: { attribute: false },
    filters: { attribute: false },
    pageSize: { attribute: 'page-size', type: Number },
    label: { type: String },
    minWidth: { attribute: 'min-width', type: String },
    emptyMessage: { attribute: 'empty-message' },
    page: { state: true },
    filterValues: { state: true },
    filtersOpen: { state: true },
  };

  columns: TableColumn<Row>[] = [];
  rows: Row[] = [];
  /** Form configuration shown inside the filter menu. */
  filters: TableFilterField[] = [];
  pageSize = DEFAULT_PAGE_SIZE;
  label = 'Tabla de datos';
  minWidth = '44rem';
  emptyMessage = 'No hay datos para mostrar.';
  page = 1;
  filterValues: FormValues = {};
  filtersOpen = false;

  #resizeObserver?: ResizeObserver;
  #filterSignal: Signal<FormValues> = createSignal<FormValues>({});
  #uid = ++tableCounter;

  // Render in light DOM so Tailwind classes and theme tokens apply.
  protected createRenderRoot(): HTMLElement {
    return this;
  }

  connectedCallback() {
    super.connectedCallback();
    document.addEventListener('click', this.#onDocumentClick);
    document.addEventListener('keydown', this.#onDocumentKeydown);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.#resizeObserver?.disconnect();
    this.#resizeObserver = undefined;
    document.removeEventListener('click', this.#onDocumentClick);
    document.removeEventListener('keydown', this.#onDocumentKeydown);
  }

  protected firstUpdated() {
    const scroll = this.querySelector<HTMLElement>('.data-table-scroll');
    if (scroll && typeof ResizeObserver !== 'undefined') {
      this.#resizeObserver = new ResizeObserver(() => this.#updateStickyOffsets());
      this.#resizeObserver.observe(scroll);
      const table = scroll.querySelector('table');
      if (table) this.#resizeObserver.observe(table);
    }
    this.#updateStickyOffsets();
  }

  protected updated() {
    this.#updateStickyOffsets();
  }

  #onDocumentClick = (event: MouseEvent) => {
    if (!this.filtersOpen) return;
    const menu = this.querySelector('[data-table-filters]');
    if (menu && event.target instanceof Node && menu.contains(event.target)) return;
    this.filtersOpen = false;
  };

  #onDocumentKeydown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') this.filtersOpen = false;
  };

  #matchesFilter(field: TableFilterField, row: Row): boolean {
    const selected = this.filterValues[field.name];

    switch (field.type) {
      case 'checkbox':
        return selected === true ? Boolean(row[field.name]) : true;
      case 'number':
        return typeof selected === 'number' ? Number(row[field.name]) === selected : true;
      case 'select':
      case 'autocomplete':
        return typeof selected === 'string' && selected !== ''
          ? String(row[field.name] ?? '') === selected
          : true;
      case 'text':
      case 'email': {
        const query = typeof selected === 'string' ? selected.trim().toLowerCase() : '';
        if (query === '') return true;
        return String(row[field.name] ?? '').toLowerCase().includes(query);
      }
    }
  }

  #filteredRows(): Row[] {
    const filters = this.filters ?? [];
    if (filters.length === 0) return this.rows ?? [];

    return (this.rows ?? []).filter((row) =>
      filters.every((filter) => this.#matchesFilter(filter, row)),
    );
  }

  #hasFilterValue(value: unknown): boolean {
    if (typeof value === 'boolean') return value;
    if (typeof value === 'number') return Number.isFinite(value);
    if (typeof value === 'string') return value.trim() !== '';
    return false;
  }

  #activeFilterCount(): number {
    return (this.filters ?? []).filter((filter) => this.#hasFilterValue(this.filterValues[filter.name]))
      .length;
  }

  #onFilterChange = (event: Event) => {
    const { values } = (event as CustomEvent<{ values: FormValues }>).detail;
    this.filterValues = { ...values };
    this.page = 1;
  };

  #clearFilters = () => {
    // Resetting the signal restores the default values in form-template.
    this.#filterSignal.set({});
    this.filterValues = {};
    this.page = 1;
  };

  #goToPage(page: number, totalPages: number) {
    this.page = Math.min(Math.max(1, page), totalPages);
  }

  #stickySide(column: TableColumn<Row>): StickyDirection {
    return column.direccionSticky ?? 'left';
  }

  #stickyStyle(column: TableColumn<Row>, index: number): string | typeof nothing {
    if (!column.sticky) return nothing;
    const side = this.#stickySide(column);
    return `${side}: var(--data-table-offset-${side}-${index}, 0px)`;
  }

  #stickyClass(column: TableColumn<Row>, layer: 'head' | 'body'): string {
    if (!column.sticky) return '';
    const side = this.#stickySide(column);
    const place = side === 'left' ? 'border-r' : 'border-l';
    return `sticky ${layer === 'head' ? 'z-20' : 'z-10'} ${place} border-line`;
  }

  #cellStyle(column: TableColumn<Row>, value: unknown, row: Row, index: number): string {
    const extra = typeof column.stylecell === 'function' ? column.stylecell(value, row, index) : column.stylecell;
    return extra ?? '';
  }

  #updateStickyOffsets() {
    const table = this.querySelector<HTMLTableElement>('table');
    if (!table) return;

    const headerCells = Array.from(table.querySelectorAll<HTMLElement>('thead th'));
    let left = 0;
    headerCells.forEach((cell, index) => {
      if (cell.dataset.stickySide !== 'left') return;
      table.style.setProperty(`--data-table-offset-left-${index}`, `${left}px`);
      left += cell.getBoundingClientRect().width;
    });

    let right = 0;
    for (let index = headerCells.length - 1; index >= 0; index -= 1) {
      const cell = headerCells[index];
      if (cell.dataset.stickySide !== 'right') continue;
      table.style.setProperty(`--data-table-offset-right-${index}`, `${right}px`);
      right += cell.getBoundingClientRect().width;
    }
  }

  #renderFilters(activeCount: number) {
    const menuId = `data-table-filters-${this.#uid}`;

    return html`
      <div class="relative" data-table-filters>
        <button
          type="button"
          class=${FILTER_BUTTON_CLASS}
          aria-haspopup="dialog"
          aria-expanded=${this.filtersOpen}
          aria-controls=${menuId}
          @click=${() => {
            this.filtersOpen = !this.filtersOpen;
          }}
        >
          <ui-icon .svg=${funnelOutline} size="sm"></ui-icon>
          <span>Filtros</span>
          ${activeCount > 0
            ? html`<span
                class="inline-flex min-w-4 items-center justify-center bg-accent px-1 text-[0.65rem] font-bold text-base"
              >
                ${activeCount}
              </span>`
            : nothing}
          <ui-icon .svg=${chevronDownOutline} size="sm"></ui-icon>
        </button>

        ${this.filtersOpen
          ? html`
              <div
                id=${menuId}
                class="absolute right-0 top-full z-30 mt-1 w-72 max-w-[calc(100vw-3rem)] border border-line bg-surface"
                role="dialog"
                aria-label="Filtros de la tabla"
              >
                <div class="flex items-center justify-between gap-2 border-b border-line px-3 py-2">
                  <span class="text-xs font-bold text-fg">Filtros</span>
                  ${activeCount > 0
                    ? html`<button
                        type="button"
                        class="cursor-pointer text-xs text-accent hover:underline"
                        @click=${this.#clearFilters}
                      >
                        Limpiar
                      </button>`
                    : nothing}
                </div>
                <div class="max-h-80 overflow-y-auto p-3">
                  <form-template
                    .fields=${this.filters ?? []}
                    .signal=${this.#filterSignal}
                    @form-change=${this.#onFilterChange}
                  ></form-template>
                </div>
              </div>
            `
          : nothing}
      </div>
    `;
  }

  protected render() {
    const columns = this.columns ?? [];
    const filters = this.filters ?? [];
    const pageSize = this.pageSize > 0 ? Math.floor(this.pageSize) : DEFAULT_PAGE_SIZE;
    const filtered = this.#filteredRows();
    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const page = Math.min(Math.max(1, this.page), totalPages);
    const startIndex = (page - 1) * pageSize;
    const pageRows = filtered.slice(startIndex, startIndex + pageSize);
    const start = total === 0 ? 0 : startIndex + 1;
    const end = Math.min(startIndex + pageSize, total);
    const activeCount = this.#activeFilterCount();
    const scrollLabel = `${this.label}: desplazamiento horizontal`;

    return html`
      <div class="data-table w-full min-w-0 border border-line bg-surface">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-2">
          <span class="text-xs font-bold uppercase tracking-wide text-muted">${this.label}</span>
          ${filters.length > 0 ? this.#renderFilters(activeCount) : nothing}
        </div>

        <div
          class="data-table-scroll overflow-x-auto overscroll-x-contain"
          role="region"
          aria-label=${scrollLabel}
          tabindex="0"
        >
          <table
            class="w-full border-separate border-spacing-0 text-left"
            style=${`min-width: ${this.minWidth}`}
            aria-label=${this.label}
          >
            <thead>
              <tr>
                ${columns.map((column, index) => {
                  const stickySide = column.sticky ? this.#stickySide(column) : nothing;
                  return html`
                    <th
                      scope="col"
                      class="whitespace-nowrap bg-base px-4 py-3 text-xs font-bold uppercase tracking-wide text-muted ${this.#stickyClass(
                        column,
                        'head',
                      )}"
                      style=${this.#stickyStyle(column, index)}
                      data-sticky-side=${stickySide}
                    >
                      ${column.label}
                    </th>
                  `;
                })}
              </tr>
            </thead>
            <tbody>
              ${pageRows.length === 0
                ? html`
                    <tr>
                      <td
                        class="bg-surface px-4 py-8 text-center text-sm text-muted"
                        colspan=${Math.max(columns.length, 1)}
                      >
                        ${this.emptyMessage}
                      </td>
                    </tr>
                  `
                : pageRows.map((row, rowIndex) => {
                    const isLast = rowIndex === pageRows.length - 1;
                    return html`
                      <tr class="group">
                        ${columns.map((column, columnIndex) => {
                          const value = row[column.key];
                          const content = column.cell
                            ? column.cell(value, row, startIndex + rowIndex)
                            : (value ?? '');
                          return html`
                            <td
                              class="bg-surface px-4 py-3 align-middle text-sm text-fg group-hover:bg-base ${isLast
                                ? ''
                                : 'border-b border-line'} ${this.#stickyClass(column, 'body')} ${this.#cellStyle(
                                column,
                                value,
                                row,
                                startIndex + rowIndex,
                              )}"
                              style=${this.#stickyStyle(column, columnIndex)}
                            >
                              ${content}
                            </td>
                          `;
                        })}
                      </tr>
                    `;
                  })}
            </tbody>
          </table>
        </div>

        <footer
          class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-line px-3 py-2 text-xs text-muted"
        >
          <p>${total === 0 ? 'Sin resultados' : `Mostrando ${start}–${end} de ${total}`}</p>
          <nav class="flex items-center gap-1" aria-label="Paginación">
            <button
              type="button"
              class=${PAGE_BUTTON_CLASS}
              aria-label="Página anterior"
              title="Página anterior"
              ?disabled=${page <= 1}
              @click=${() => this.#goToPage(page - 1, totalPages)}
            >
              <ui-icon .svg=${chevronLeftOutline} size="sm"></ui-icon>
            </button>
            <span class="px-1.5" aria-live="polite">Página ${page} de ${totalPages}</span>
            <button
              type="button"
              class=${PAGE_BUTTON_CLASS}
              aria-label="Página siguiente"
              title="Página siguiente"
              ?disabled=${page >= totalPages}
              @click=${() => this.#goToPage(page + 1, totalPages)}
            >
              <ui-icon .svg=${chevronRightOutline} size="sm"></ui-icon>
            </button>
          </nav>
        </footer>
      </div>
    `;
  }
}

customElements.define('data-table', DataTable);

declare global {
  interface HTMLElementTagNameMap {
    'data-table': DataTable;
  }
}
