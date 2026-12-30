/** Placeholder where the router mounts a child route page. */
export class RouterOutlet extends HTMLElement {}

customElements.define('router-outlet', RouterOutlet);

declare global {
  interface HTMLElementTagNameMap {
    'router-outlet': RouterOutlet;
  }
}
