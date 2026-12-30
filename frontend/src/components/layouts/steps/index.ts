import { LitElement, html, nothing } from 'lit';
import type { Signal, Unsubscribe } from '../../../shared/context/signal';
import type { StepItem } from './types';

type DisplayEntry = { type: 'step'; index: number } | { type: 'ellipsis' };

/**
 * Steps navigation.
 * - With 5 steps or fewer, all are shown.
 * - With more than 5, only the first, the 3 around the current one and the last are shown.
 *   Gaps are drawn as an ellipsis.
 * - The current step moves with the `current` property (0-based), with an optional
 *   signal passed in `signal`, or with the goTo/next/prev methods.
 * - Each step can have a tooltip and an onClick callback for clicks on its number.
 */
export class StepsNav extends LitElement {
  static properties = {
    steps: { attribute: false },
    current: { type: Number },
    signal: { attribute: false },
  };

  steps: StepItem[] = [];
  current = 0;
  signal?: Signal<number>;

  #unsubscribeSignal?: Unsubscribe;
  #boundSignal?: Signal<number>;

  // Render in light DOM so Tailwind classes and theme tokens apply.
  protected createRenderRoot(): HTMLElement {
    return this;
  }

  connectedCallback() {
    super.connectedCallback();
    this.#bindSignal();
  }

  disconnectedCallback() {
    this.#unsubscribeSignal?.();
    this.#unsubscribeSignal = undefined;
    this.#boundSignal = undefined;
    super.disconnectedCallback();
  }

  protected willUpdate(changed: Map<PropertyKey, unknown>) {
    if (changed.has('signal')) this.#bindSignal();

    // Moving `current` from outside keeps the bound signal in sync.
    if (changed.has('current') && this.#boundSignal && this.#boundSignal.get() !== this.current) {
      this.#boundSignal.set(this.current);
    }
  }

  /** Public methods to move the current step (internal signal). */
  goTo(index: number) {
    const target = this.#clamp(index);
    if (target === this.#activeIndex()) return;

    this.current = target;
    this.signal?.set(target);
  }

  next() {
    this.goTo(this.#activeIndex() + 1);
  }

  prev() {
    this.goTo(this.#activeIndex() - 1);
  }

  protected render() {
    const total = this.steps.length;
    if (total === 0) return nothing;

    const active = this.#activeIndex();
    const entries = this.#entries(total, active);

    return html`
      <nav class="flex w-full items-center" aria-label="Pasos">
        ${entries.map((entry, position) => {
          const connector =
            position > 0
              ? html`<span class="h-px min-w-2 flex-1 bg-line" aria-hidden="true"></span>`
              : nothing;

          if (entry.type === 'ellipsis') {
            return html`${connector}
              <span class="px-1 text-muted" aria-hidden="true">…</span>`;
          }

          const step = this.steps[entry.index]!;
          const isActive = entry.index === active;
          const clickable = Boolean(step.onClick);
          const stateClass = isActive
            ? 'border-accent bg-accent font-bold text-[var(--bg-base)]'
            : 'border-line bg-base text-muted';
          const cursorClass = clickable
            ? isActive
              ? 'cursor-pointer'
              : 'cursor-pointer hover:border-accent hover:text-accent'
            : 'cursor-default';

          return html`${connector}
            <div class="group relative shrink-0">
              <button
                type="button"
                class="flex h-9 w-9 items-center justify-center border text-sm transition-colors ${stateClass} ${cursorClass}"
                ?disabled=${!clickable}
                aria-current=${isActive ? 'step' : nothing}
                aria-label=${`${step.label ? `${step.label}, ` : ''}paso ${entry.index + 1} de ${total}`}
                @click=${() => step.onClick?.()}
              >
                ${entry.index + 1}
              </button>
              ${step.tooltip
                ? html`
                    <span
                      role="tooltip"
                      class="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 hidden w-max max-w-[14rem] -translate-x-1/2 border border-line bg-surface px-2 py-1 text-center text-xs font-normal text-fg shadow-lg group-hover:block group-focus-within:block"
                    >
                      ${step.tooltip}
                    </span>
                  `
                : nothing}
            </div>`;
        })}
      </nav>
    `;
  }

  #clamp(index: number): number {
    const last = Math.max(this.steps.length - 1, 0);
    return Math.min(Math.max(Math.trunc(index) || 0, 0), last);
  }

  #activeIndex(): number {
    return this.#clamp(this.current);
  }

  #bindSignal() {
    if (this.#boundSignal === this.signal) return;

    this.#unsubscribeSignal?.();
    this.#unsubscribeSignal = undefined;
    this.#boundSignal = this.signal;
    if (!this.signal) return;

    this.#unsubscribeSignal = this.signal.subscribe((value) => {
      this.current = value;
    });
    this.current = this.signal.get();
  }

  /**
   * Build the entries to show. With more than 5 steps: first, the 3 around
   * the current one (clamped to keep 3) and last; gaps become an ellipsis.
   */
  #entries(total: number, active: number): DisplayEntry[] {
    if (total <= 5) {
      return Array.from({ length: total }, (_, index) => ({ type: 'step', index }));
    }

    const windowStart = Math.max(0, Math.min(active - 1, total - 3));
    const indexes = new Set<number>([0, windowStart, windowStart + 1, windowStart + 2, total - 1]);
    const sorted = [...indexes].sort((a, b) => a - b);

    const entries: DisplayEntry[] = [];
    let previous = -1;

    for (const index of sorted) {
      if (previous !== -1 && index - previous > 1) {
        entries.push({ type: 'ellipsis' });
      }
      entries.push({ type: 'step', index });
      previous = index;
    }

    return entries;
  }
}

customElements.define('steps-nav', StepsNav);

declare global {
  interface HTMLElementTagNameMap {
    'steps-nav': StepsNav;
  }
}
