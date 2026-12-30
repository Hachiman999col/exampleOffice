import { LitElement, html, nothing, type TemplateResult } from "lit";
import { navigate } from "../../../shared/context/router";

/**
 * Card for public forms: title on the left, exit button on the right.
 * The body is passed in the `content` property (light DOM has no working slots).
 */
export class FormCard extends LitElement {
  static properties = {
    title: { type: String },
    goBackUrl: { type: String },
    content: { attribute: false },
  };

  title = "";
  goBackUrl = "/login";
  content?: TemplateResult;

  // Render in light DOM so Tailwind classes and theme tokens apply.
  protected createRenderRoot(): HTMLElement {
    return this;
  }

  protected render() {
    return html`
      <article class="w-full border border-line bg-surface p-6">
        <header class="flex items-start justify-between gap-4">
          <h2 class="text-2xl font-bold text-fg">${this.title}</h2>
          <button
            type="button"
            class="btn text-sm"
            @click=${() => navigate(this.goBackUrl || "/login")}
          >
            Salir
          </button>
        </header>
        <div class="mt-5">${this.content ?? nothing}</div>
      </article>
    `;
  }
}

customElements.define("form-card", FormCard);

declare global {
  interface HTMLElementTagNameMap {
    "form-card": FormCard;
  }
}
