import { LitElement, html } from 'lit';
import { live } from 'lit/directives/live.js';

/**
 * One-time code input: one box per digit.
 * Emits `otp-change` with `{ value }` on every change.
 */
export class OtpInput extends LitElement {
  static properties = {
    length: { type: Number },
    label: { type: String },
    digits: { state: true },
  };

  length = 6;
  label = 'Código de verificación';
  digits: string[] = [];

  // Render in light DOM so Tailwind classes apply.
  protected createRenderRoot(): HTMLElement {
    return this;
  }

  get value(): string {
    return this.digits.join('');
  }

  connectedCallback() {
    super.connectedCallback();
    this.#ensureDigits();
  }

  protected willUpdate(changed: Map<PropertyKey, unknown>) {
    if (changed.has('length')) this.#ensureDigits();
  }

  protected render() {
    return html`
      <div class="flex gap-2" role="group" aria-label=${this.label}>
        ${this.digits.map(
          (digit, index) => html`
            <input
              class="field-input w-11 text-center text-lg"
              type="text"
              inputmode="numeric"
              pattern="[0-9]*"
              autocomplete=${index === 0 ? 'one-time-code' : 'off'}
              aria-label=${`${this.label}, dígito ${index + 1} de ${this.digits.length}`}
              .value=${live(digit)}
              @focus=${(event: FocusEvent) => (event.target as HTMLInputElement).select()}
              @keydown=${(event: KeyboardEvent) => this.#onKeydown(event, index)}
              @input=${(event: Event) => this.#onInput(event, index)}
              @paste=${(event: ClipboardEvent) => this.#onPaste(event, index)}
              @copy=${(event: ClipboardEvent) => this.#onCopy(event)}
            />
          `,
        )}
      </div>
    `;
  }

  #ensureDigits() {
    const size = Math.max(1, Math.floor(this.length) || 6);
    if (this.digits.length === size) return;
    this.digits = Array.from({ length: size }, (_, index) => this.digits[index] ?? '');
  }

  #inputs(): HTMLInputElement[] {
    return Array.from(this.querySelectorAll('input'));
  }

  #focusAt(index: number) {
    const input = this.#inputs()[Math.max(0, Math.min(index, this.digits.length - 1))];
    input?.focus();
  }

  #setDigits(next: string[], focusIndex?: number) {
    this.digits = next;
    this.dispatchEvent(
      new CustomEvent('otp-change', {
        detail: { value: this.value },
        bubbles: true,
        composed: true,
      }),
    );
    if (focusIndex !== undefined) this.#focusAt(focusIndex);
  }

  #onKeydown(event: KeyboardEvent, index: number) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    if (/^[0-9]$/.test(event.key)) {
      event.preventDefault();
      const next = [...this.digits];
      next[index] = event.key;
      this.#setDigits(next, index + 1);
      return;
    }

    if (event.key === 'Backspace') {
      event.preventDefault();
      const next = [...this.digits];

      if (next[index] !== '') {
        next[index] = '';
        this.#setDigits(next, index);
        return;
      }

      if (index > 0) {
        next[index - 1] = '';
        this.#setDigits(next, index - 1);
      }
      return;
    }

    if (event.key === 'Delete') {
      event.preventDefault();
      if (this.digits[index] === '') return;
      const next = [...this.digits];
      next[index] = '';
      this.#setDigits(next, index);
      return;
    }

    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      this.#focusAt(index - 1);
      return;
    }

    if (event.key === 'ArrowRight') {
      event.preventDefault();
      this.#focusAt(index + 1);
      return;
    }

    // Any other printable key is not a number: block it.
    if (event.key.length === 1) event.preventDefault();
  }

  #onInput(event: Event, index: number) {
    const input = event.target as HTMLInputElement;
    const typed = input.value.replace(/\D/g, '');
    const next = [...this.digits];

    if (typed === '') {
      if (next[index] === '') return;
      next[index] = '';
      this.#setDigits(next, index);
      return;
    }

    this.#fillFrom(next, typed.split(''), index);
  }

  #onPaste(event: ClipboardEvent, index: number) {
    event.preventDefault();
    const pasted = event.clipboardData?.getData('text') ?? '';
    const typed = pasted.replace(/\D/g, '').split('');
    if (typed.length === 0) return;

    const start = typed.length >= this.digits.length ? 0 : index;
    this.#fillFrom([...this.digits], typed, start);
  }

  #onCopy(event: ClipboardEvent) {
    const complete = this.digits.every((digit) => digit !== '');
    if (!complete || !event.clipboardData) return;
    event.preventDefault();
    event.clipboardData.setData('text/plain', this.value);
  }

  #fillFrom(next: string[], typed: string[], start: number) {
    for (let offset = 0; offset < typed.length && start + offset < next.length; offset++) {
      next[start + offset] = typed[offset];
    }

    const firstEmpty = next.findIndex((digit, position) => position >= start && digit === '');
    const focusIndex = next.every((digit) => digit !== '')
      ? next.length - 1
      : firstEmpty === -1
        ? Math.min(start + typed.length, next.length - 1)
        : firstEmpty;

    this.#setDigits(next, focusIndex);
  }
}

customElements.define('otp-input', OtpInput);

declare global {
  interface HTMLElementTagNameMap {
    'otp-input': OtpInput;
  }
}
