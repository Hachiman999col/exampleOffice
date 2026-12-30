import { LitElement, html, nothing } from 'lit';
import type { FormInput, FormTree } from '../../shared/core/api/types';

/** Read-only view of a form tree (sections and inputs). */
export class FormPreview extends LitElement {
  static properties = {
    form: { attribute: false },
  };

  form: FormTree | null = null;

  // Render in light DOM so Tailwind classes and theme tokens apply.
  protected createRenderRoot(): HTMLElement {
    return this;
  }

  #renderInput(input: FormInput) {
    return html`
      <li class="flex flex-wrap items-center gap-2 border-b border-line py-2 text-sm last:border-b-0">
        <span class="font-bold text-fg">${input.label || input.name}</span>
        <code class="text-xs text-muted">${input.name}</code>
        <span class="border border-line px-1.5 py-0.5 text-xs text-muted">${input.type}</span>
        ${input.requiered
          ? html`<span class="border border-accent px-1.5 py-0.5 text-xs text-accent">Obligatorio</span>`
          : nothing}
        ${input.optionParam
          ? html`<span class="text-xs text-muted">Opciones: ${input.optionParam}</span>`
          : nothing}
        ${input.nameValidations?.length
          ? html`<span class="text-xs text-muted">
              Reglas: ${input.nameValidations.map((rule) => `${rule.type} ${rule.value}`).join(', ')}
            </span>`
          : nothing}
      </li>
    `;
  }

  protected render() {
    if (!this.form) {
      return html`<p class="text-sm text-muted">No hay formulario para mostrar.</p>`;
    }

    const sections = this.form.sections ?? [];

    return html`
      <div class="space-y-5">
        <div>
          <h3 class="text-lg font-bold text-fg">${this.form.name}</h3>
          <p class="text-xs text-muted">${this.form.logName}</p>
        </div>
        ${sections.length === 0
          ? html`<p class="text-sm text-muted">El formulario no tiene secciones.</p>`
          : sections.map(
              (section, index) => html`
                <section class="border border-line bg-base p-3">
                  <div class="mb-1 flex flex-wrap items-center gap-2">
                    <span class="text-xs text-muted">Sección ${index + 1}</span>
                    ${section.active === false
                      ? html`<span class="border border-line px-1.5 py-0.5 text-xs text-muted">
                          Inactiva
                        </span>`
                      : nothing}
                  </div>
                  <h4 class="font-bold text-fg">${section.name}</h4>
                  ${section.description
                    ? html`<p class="mt-1 text-xs text-muted">${section.description}</p>`
                    : nothing}
                  <ul class="mt-2">
                    ${(section.inputs ?? []).map((input) => this.#renderInput(input))}
                  </ul>
                </section>
              `,
            )}
      </div>
    `;
  }
}

customElements.define('form-preview', FormPreview);

declare global {
  interface HTMLElementTagNameMap {
    'form-preview': FormPreview;
  }
}
