import { LitElement, html } from 'lit';
import './components/layouts/app-router/index';

export class AppRoot extends LitElement {
  // Render in light DOM so Tailwind classes and theme tokens apply.
  protected createRenderRoot(): HTMLElement {
    return this;
  }

  protected render() {
    return html`<app-router></app-router>`;
  }
}

customElements.define('app-root', AppRoot);

declare global {
  interface HTMLElementTagNameMap {
    'app-root': AppRoot;
  }
}
