import { LitElement, html, nothing, type PropertyValues, type TemplateResult } from 'lit';
import xMarkOutline from 'heroicons/24/outline/x-mark.svg?raw';
import '../ui/icons/index';

let modalCounter = 0;

/**
 * Reusable modal template built with the system card styles.
 * - `content` receives the modal body (light DOM has no working slots).
 * - The submit and cancel actions are properties of the modal: `submitLabel`,
 *   `cancelLabel`, `submitDisabled`, `onSubmit` and `onCancel`. The modal paints
 *   the buttons and calls the callbacks; the parent controls `open`.
 * - Escape, the close button, Cancel and a click on the backdrop call `onCancel`.
 */
export class ModalTemplate extends LitElement {
  static properties = {
    open: { type: Boolean, reflect: true },
    title: { type: String },
    content: { attribute: false },
    submitLabel: { attribute: 'submit-label', type: String },
    cancelLabel: { attribute: 'cancel-label', type: String },
    submitDisabled: { attribute: 'submit-disabled', type: Boolean },
    hideCancel: { attribute: 'hide-cancel', type: Boolean },
    onSubmit: { attribute: false },
    onCancel: { attribute: false },
  };

  open = false;
  title = '';
  content?: TemplateResult;
  submitLabel = 'Guardar';
  cancelLabel = 'Cancelar';
  submitDisabled = false;
  hideCancel = false;
  onSubmit?: () => void;
  onCancel?: () => void;

  #uid = ++modalCounter;
  #lastFocused: HTMLElement | null = null;

  // Render in light DOM so Tailwind classes and theme tokens apply.
  protected createRenderRoot(): HTMLElement {
    return this;
  }

  connectedCallback() {
    super.connectedCallback();
    document.addEventListener('keydown', this.#onKeydown);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    document.removeEventListener('keydown', this.#onKeydown);
  }

  protected updated(changed: PropertyValues<this>) {
    if (!changed.has('open')) return;

    if (this.open) {
      this.#lastFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      this.querySelector<HTMLElement>('[role="dialog"]')?.focus();
    } else if (this.#lastFocused) {
      this.#lastFocused.focus();
      this.#lastFocused = null;
    }
  }

  #onKeydown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || !this.open) return;
    event.stopPropagation();
    this.#cancel();
  };

  #submit = () => {
    if (this.submitDisabled) return;
    this.onSubmit?.();
  };

  #cancel = () => {
    this.onCancel?.();
  };

  #onBackdropClick = (event: MouseEvent) => {
    if (event.target === event.currentTarget) this.#cancel();
  };

  protected render() {
    if (!this.open) return nothing;

    const titleId = `modal-title-${this.#uid}`;

    return html`
      <div
        class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
        @click=${this.#onBackdropClick}
      >
        <article
          role="dialog"
          aria-modal="true"
          aria-labelledby=${titleId}
          tabindex="-1"
          class="flex max-h-[calc(100dvh-2rem)] w-full max-w-lg flex-col border border-line bg-surface shadow-xl"
        >
          <header class="flex shrink-0 items-start justify-between gap-4 border-b border-line px-5 py-4">
            <h2 id=${titleId} class="text-xl font-bold text-fg">${this.title}</h2>
            <button
              type="button"
              class="flex h-8 w-8 shrink-0 items-center justify-center border border-line text-muted hover:text-fg"
              aria-label="Cerrar"
              title="Cerrar"
              @click=${this.#cancel}
            >
              <ui-icon .svg=${xMarkOutline} size="sm"></ui-icon>
            </button>
          </header>

          <div class="min-h-0 flex-1 overflow-y-auto px-5 py-4">${this.content ?? nothing}</div>

          <footer class="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-line px-5 py-3">
            ${this.hideCancel
              ? nothing
              : html`<button type="button" class="btn text-sm" @click=${this.#cancel}>
                  ${this.cancelLabel}
                </button>`}
            <button
              type="button"
              class="btn btn-accent text-sm"
              ?disabled=${this.submitDisabled}
              @click=${this.#submit}
            >
              ${this.submitLabel}
            </button>
          </footer>
        </article>
      </div>
    `;
  }
}

customElements.define('modal-template', ModalTemplate);

declare global {
  interface HTMLElementTagNameMap {
    'modal-template': ModalTemplate;
  }
}
