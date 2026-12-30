import { LitElement, html, nothing } from 'lit';
import type { FormAnswers, FormTree } from '../../../shared/core/api/types';
import { buildAnswerSections } from './methods';

/** Read-only answers grouped by form section. */
export class InvitationAnswers extends LitElement {
  static properties = {
    form: { attribute: false },
    answers: { attribute: false },
  };

  form: FormTree | null = null;
  answers: FormAnswers | null = null;

  // Render in light DOM so Tailwind classes and theme tokens apply.
  protected createRenderRoot(): HTMLElement {
    return this;
  }

  protected render() {
    const sections = buildAnswerSections(this.form, this.answers);

    if (sections.length === 0) {
      return html`<p class="text-sm text-muted">No hay respuestas para mostrar.</p>`;
    }

    return html`
      <div class="space-y-4">
        ${sections.map(
          (row) => html`
            <section class="border border-line bg-base p-3">
              <h3 class="font-bold text-fg">${row.section.name}</h3>
              ${row.section.description
                ? html`<p class="mt-1 text-xs text-muted">${row.section.description}</p>`
                : nothing}
              <dl class="mt-3 space-y-1.5">
                ${row.rows.map(
                  (answer) => html`
                    <div class="flex flex-col gap-0.5 text-sm sm:flex-row sm:gap-3">
                      <dt class="shrink-0 text-muted sm:w-56">${answer.input.label || answer.input.name}</dt>
                      <dd class="min-w-0 break-words text-fg">${answer.display}</dd>
                    </div>
                  `,
                )}
              </dl>
            </section>
          `,
        )}
      </div>
    `;
  }
}

customElements.define('invitation-answers', InvitationAnswers);

declare global {
  interface HTMLElementTagNameMap {
    'invitation-answers': InvitationAnswers;
  }
}
