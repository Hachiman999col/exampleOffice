import { LitElement, html, nothing } from 'lit';
import { unsafeHTML } from 'lit/directives/unsafe-html.js';

const SIZE_CLASS = {
  sm: 'size-4',
  md: 'size-5',
  lg: 'size-6',
} as const;

type IconSize = keyof typeof SIZE_CLASS;

/**
 * Inline SVG icon. Pass the raw markup of a Heroicons SVG in `svg`:
 * `import homeOutline from 'heroicons/24/outline/home.svg?raw'`.
 * Color comes from `currentColor`, so it inherits the parent text color.
 */
export class Icon extends LitElement {
  static properties = {
    svg: { attribute: false },
    size: { type: String },
    label: { type: String },
  };

  svg = '';
  size: IconSize = 'md';
  label = '';

  // Render in light DOM so Tailwind classes and theme tokens apply.
  protected createRenderRoot(): HTMLElement {
    return this;
  }

  protected render() {
    if (!this.svg) return nothing;

    const sizeClass = SIZE_CLASS[this.size] ?? SIZE_CLASS.md;
    const markup = this.svg.replace('<svg ', `<svg class="${sizeClass} shrink-0" `);

    return html`
      <span
        class="inline-flex align-middle"
        role=${this.label ? 'img' : nothing}
        aria-label=${this.label || nothing}
      >
        ${unsafeHTML(markup)}
      </span>
    `;
  }
}

customElements.define('ui-icon', Icon);

declare global {
  interface HTMLElementTagNameMap {
    'ui-icon': Icon;
  }
}
