import { LitElement, html, nothing } from 'lit';
import '../../../components/ui/cards/index';
import '../../../components/ui/answers/index';
import '../../../components/forms/form-template';
import '../../../components/layouts/steps/index';
import type { FieldDef, FormValues } from '../../../components/forms/form.types';
import type { StepItem } from '../../../components/layouts/steps/types';
import { createSignal, type Signal, type Unsubscribe } from '../../../shared/context/signal';
import { navigate } from '../../../shared/context/router';
import { ApiError, clearFillToken, getFillToken } from '../../../shared/core/api/config';
import {
  getFormSession,
  updateFormAnswers,
  uploadPublicFormFile,
} from '../../../shared/core/api/general';
import type { FormSection, PublicFormSession } from '../../../shared/core/api/types';
import { describeApiError } from '../../../shared/methods/api-error';
import { isUuid } from '../../../shared/validations/uuid';
import { FORM_COMPLETE_MESSAGES } from './constants';
import {
  activeInputs,
  activeSections,
  buildFormFieldDefs,
  defaultValuesForSection,
  isAnswersFinished,
  mapSectionErrors,
  mergeSectionValues,
  resolveSectionFiles,
  sectionIndexForErrors,
  sectionValues,
} from './methods';

export class FormCompletePage extends LitElement {
  static properties = {
    loading: { state: true },
    error: { state: true },
    formError: { state: true },
    status: { state: true },
    saving: { state: true },
    submitting: { state: true },
    finished: { state: true },
    current: { state: true },
    session: { state: true },
    fieldsBySection: { state: true },
    sectionErrors: { state: true },
  };

  routeParams: Record<string, string> = {};
  loading = true;
  error = '';
  formError = '';
  status = '';
  saving = false;
  submitting = false;
  finished = false;
  current = 0;
  session: PublicFormSession | null = null;
  fieldsBySection: FieldDef[][] = [];
  sectionErrors: Record<string, string> = {};

  #sections: FormSection[] = [];
  #signals: Signal<FormValues>[] = [];
  #steps: StepItem[] = [];
  #lastDepartment: string[] = [];
  #stepSignal: Signal<number> = createSignal(0);
  #unsubscribeStep?: Unsubscribe;

  // Render in light DOM so Tailwind classes and theme tokens apply.
  protected createRenderRoot(): HTMLElement {
    return this;
  }

  connectedCallback() {
    super.connectedCallback();
    this.#unsubscribeStep = this.#stepSignal.subscribe((index) => {
      this.current = index;
    });

    const uuid = this.#uuid();
    if (!isUuid(uuid)) {
      this.loading = false;
      this.error = FORM_COMPLETE_MESSAGES.invalidLinkDetail;
      return;
    }
    if (!getFillToken(uuid)) {
      navigate(`/form/${uuid}`, { replace: true });
      return;
    }
    void this.#load();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.#unsubscribeStep?.();
    this.#unsubscribeStep = undefined;
  }

  #uuid(): string {
    return this.routeParams.uuid ?? '';
  }

  async #load() {
    const uuid = this.#uuid();
    this.loading = true;
    this.error = '';
    try {
      const session = await getFormSession(uuid);
      if (this.#uuid() !== uuid) return;
      this.#applySession(session);
    } catch (error) {
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
        clearFillToken(uuid);
        navigate(`/form/${uuid}`, { replace: true });
        return;
      }
      this.error = describeApiError(error, FORM_COMPLETE_MESSAGES.loadError);
    } finally {
      this.loading = false;
    }
  }

  #applySession(session: PublicFormSession) {
    this.session = session;
    this.#sections = activeSections(session.form);
    const answerValues = session.answers?.values ?? {};
    this.#signals = this.#sections.map((section) =>
      createSignal<FormValues>(defaultValuesForSection(section, answerValues)),
    );
    this.fieldsBySection = this.#sections.map((section, index) =>
      buildFormFieldDefs(section, this.#signals[index].get()),
    );
    this.#lastDepartment = this.#sections.map((section) => {
      const field = activeInputs(section).find(
        (input) => input.type === 'select' && input.optionParam === 'department',
      );
      if (!field) return '';
      const signal = this.#signals[this.#sections.indexOf(section)];
      return String(signal?.get()[field.name] ?? '');
    });
    this.#steps = this.#sections.map((section, index) => ({
      label: section.name,
      tooltip: section.description ?? undefined,
      onClick: () => void this.#goTo(index),
    }));
    this.#stepSignal.set(0);
    this.current = 0;
    this.sectionErrors = {};
    this.formError = '';
    this.status = '';
    this.finished = isAnswersFinished(session.answers);
    this.loading = false;
  }

  #onValuesChange = (event: Event) => {
    const index = this.current;
    const section = this.#sections[index];
    if (!section) return;
    const { values } = (event as CustomEvent<{ values: FormValues }>).detail;

    if (this.formError) this.formError = '';
    if (Object.keys(this.sectionErrors).length > 0) this.sectionErrors = {};

    const departmentInput = activeInputs(section).find(
      (input) => input.type === 'select' && input.optionParam === 'department',
    );
    const hasMunicipality = activeInputs(section).some(
      (input) => input.type === 'select' && input.optionParam === 'municipality',
    );
    if (departmentInput && hasMunicipality) {
      const department = String(values[departmentInput.name] ?? '');
      if (department !== this.#lastDepartment[index]) {
        this.#lastDepartment[index] = department;
        const nextFields = buildFormFieldDefs(section, values);
        this.fieldsBySection = this.fieldsBySection.map((fields, fieldIndex) =>
          fieldIndex === index ? nextFields : fields,
        );
      }
    }
  };

  #uploadFile = async (file: File): Promise<string> => {
    try {
      const uploaded = await uploadPublicFormFile(this.#uuid(), file);
      return uploaded.id;
    } catch (error) {
      throw new Error(describeApiError(error, FORM_COMPLETE_MESSAGES.uploadError));
    }
  };

  async #saveCurrentDraft(): Promise<boolean> {
    if (!this.session || this.finished) return true;
    const index = this.current;
    const section = this.#sections[index];
    const signal = this.#signals[index];
    if (!section || !signal) return true;

    this.saving = true;
    this.formError = '';
    try {
      const resolved = await resolveSectionFiles(section, signal.get(), this.#uploadFile);
      if (JSON.stringify(resolved) !== JSON.stringify(signal.get())) signal.set(resolved);
      const response = await updateFormAnswers(this.#uuid(), {
        values: sectionValues(section, resolved),
        formStatus: 'draft',
      });
      this.session = { ...this.session, answers: response.answers };
      this.status = FORM_COMPLETE_MESSAGES.draftSaved;
      return true;
    } catch (error) {
      this.formError = describeApiError(error, FORM_COMPLETE_MESSAGES.saveError);
      return false;
    } finally {
      this.saving = false;
    }
  }

  async #goTo(index: number) {
    if (this.finished || this.saving || this.submitting) return;
    if (index === this.current || index < 0 || index >= this.#sections.length) return;
    const saved = await this.#saveCurrentDraft();
    if (!saved) return;
    this.#stepSignal.set(index);
    this.current = index;
  }

  #submit = async () => {
    if (this.submitting || this.saving || !this.session) return;
    this.submitting = true;
    this.formError = '';
    this.sectionErrors = {};
    this.status = '';

    try {
      const valuesBySection: FormValues[] = [];
      for (let index = 0; index < this.#sections.length; index++) {
        const section = this.#sections[index];
        const signal = this.#signals[index];
        const resolved = await resolveSectionFiles(section, signal.get(), this.#uploadFile);
        if (JSON.stringify(resolved) !== JSON.stringify(signal.get())) signal.set(resolved);
        const nextFields = buildFormFieldDefs(section, resolved);
        this.fieldsBySection = this.fieldsBySection.map((fields, fieldIndex) =>
          fieldIndex === index ? nextFields : fields,
        );
        valuesBySection.push(sectionValues(section, resolved));
      }

      const response = await updateFormAnswers(this.#uuid(), {
        values: mergeSectionValues(valuesBySection),
        formStatus: 'finish',
      });
      this.session = { ...this.session, answers: response.answers };
      this.finished = true;
      this.status = FORM_COMPLETE_MESSAGES.finishSuccess;
    } catch (error) {
      if (error instanceof ApiError && error.status === 422) {
        const first = sectionIndexForErrors(this.#sections, error.errors);
        if (first >= 0) {
          this.sectionErrors = mapSectionErrors(error.errors, this.#sections[first]);
          this.#stepSignal.set(first);
          this.current = first;
        }
        this.formError = error.message || 'El formulario tiene errores de validación.';
      } else if (error instanceof ApiError && error.status === 409) {
        try {
          const session = await getFormSession(this.#uuid());
          this.#applySession(session);
          this.formError = error.message || 'El formulario ya está finalizado.';
        } catch {
          this.formError = error.message || 'El formulario ya está finalizado.';
        }
      } else {
        this.formError = describeApiError(error, FORM_COMPLETE_MESSAGES.submitError);
      }
    } finally {
      this.submitting = false;
    }
  };

  #renderFinished(uuid: string) {
    const session = this.session;
    if (!session) return nothing;

    return html`
      <main class="flex min-h-screen items-center justify-center py-10">
        <form-card
          title=${FORM_COMPLETE_MESSAGES.finishedTitle}
          class="block w-[90%] sm:w-[80%]"
          .content=${html`
            <div class="space-y-5">
              <p class="text-sm text-muted">${FORM_COMPLETE_MESSAGES.finishedDetail}</p>
              ${this.status
                ? html`<p class="text-sm text-fg" role="status">${this.status}</p>`
                : nothing}
              <invitation-answers
                .form=${session.form}
                .answers=${session.answers}
              ></invitation-answers>
              <button
                type="button"
                class="btn btn-accent text-sm"
                @click=${() => navigate('/login')}
              >
                Ir a iniciar sesión
              </button>
            </div>
          `}
        ></form-card>
      </main>
    `;
  }

  protected render() {
    const uuid = this.#uuid();

    if (!isUuid(uuid)) {
      return html`
        <main class="flex min-h-screen items-center justify-center px-6 py-10">
          <form-card
            title=${FORM_COMPLETE_MESSAGES.invalidLink}
            class="block w-[90%] max-w-[32rem] sm:w-[80%]"
            .content=${html`
              <p class="text-sm text-muted" role="alert">
                ${FORM_COMPLETE_MESSAGES.invalidLinkDetail}
              </p>
            `}
          ></form-card>
        </main>
      `;
    }

    if (this.loading) {
      return html`
        <main class="flex min-h-screen items-center justify-center px-6 py-10">
          <form-card
            title="Formulario"
            class="block w-[90%] max-w-[32rem] sm:w-[80%]"
            .content=${html`
              <p class="text-sm text-muted" role="status">${FORM_COMPLETE_MESSAGES.loading}</p>
            `}
          ></form-card>
        </main>
      `;
    }

    if (this.error) {
      return html`
        <main class="flex min-h-screen items-center justify-center px-6 py-10">
          <form-card
            title=${FORM_COMPLETE_MESSAGES.loadError}
            class="block w-[90%] max-w-[32rem] sm:w-[80%]"
            .content=${html`
              <p class="text-sm text-accent" role="alert">${this.error}</p>
              <a class="btn mt-4 inline-block text-sm" href=${`/form/${uuid}`}>
                Volver al código de acceso
              </a>
            `}
          ></form-card>
        </main>
      `;
    }

    if (this.finished) return this.#renderFinished(uuid);

    const session = this.session;
    if (!session) return nothing;

    if (this.#sections.length === 0) {
      return html`
        <main class="flex min-h-screen items-center justify-center px-6 py-10">
          <form-card
            title=${session.form.name}
            class="block w-[90%] max-w-[32rem] sm:w-[80%]"
            .content=${html`
              <p class="text-sm text-muted">${FORM_COMPLETE_MESSAGES.noSections}</p>
            `}
          ></form-card>
        </main>
      `;
    }

    const current = Math.min(Math.max(this.current, 0), this.#sections.length - 1);
    const section = this.#sections[current];
    if (!section) return nothing;
    const signal = this.#signals[current];
    const fields = this.fieldsBySection[current] ?? [];
    const isLast = current === this.#sections.length - 1;
    const busy = this.saving || this.submitting;
    const clientName = `${session.user.name ?? ''} ${session.user.lastName ?? ''}`.trim();

    return html`
      <main class="flex min-h-screen items-center justify-center py-10">
        <form-card
          title=${session.form.name}
          class="block w-[90%] sm:w-[80%]"
          .content=${html`
            <div class="space-y-6">
              ${clientName
                ? html`<p class="text-xs text-muted">Cliente: ${clientName}</p>`
                : nothing}
              <div class="pb-2">
                <steps-nav .steps=${this.#steps} .signal=${this.#stepSignal}></steps-nav>
              </div>
              <div class="flex flex-col gap-1">
                <p class="text-xs text-muted">
                  Paso ${current + 1} de ${this.#sections.length}
                </p>
                <h3 class="text-lg font-bold text-fg">${section.name}</h3>
                ${section.description
                  ? html`<p class="text-sm text-muted">${section.description}</p>`
                  : nothing}
              </div>
              ${this.formError
                ? html`<p class="text-sm text-accent" role="alert">${this.formError}</p>`
                : nothing}
              <form-template
                .fields=${fields}
                .signal=${signal}
                .errors=${this.sectionErrors}
                @form-change=${this.#onValuesChange}
                @form-submit=${(event: Event) => event.preventDefault()}
              ></form-template>
              ${this.status
                ? html`<p class="text-xs text-muted" role="status">${this.status}</p>`
                : nothing}
              <div class="mt-2 flex flex-wrap justify-between gap-3">
                <button
                  type="button"
                  class="btn text-sm"
                  ?disabled=${current === 0 || busy}
                  @click=${() => void this.#goTo(current - 1)}
                >
                  Anterior
                </button>
                <div class="flex flex-wrap gap-2">
                  <button
                    type="button"
                    class="btn text-sm"
                    ?disabled=${busy}
                    @click=${() => void this.#saveCurrentDraft()}
                  >
                    ${this.saving ? 'Guardando…' : 'Guardar borrador'}
                  </button>
                  ${isLast
                    ? html`
                        <button
                          type="button"
                          class="btn btn-accent text-sm"
                          ?disabled=${busy}
                          @click=${() => void this.#submit()}
                        >
                          ${this.submitting ? 'Enviando…' : 'Enviar formulario'}
                        </button>
                      `
                    : html`
                        <button
                          type="button"
                          class="btn btn-accent text-sm"
                          ?disabled=${busy}
                          @click=${() => void this.#goTo(current + 1)}
                        >
                          Siguiente
                        </button>
                      `}
                </div>
              </div>
            </div>
          `}
        ></form-card>
      </main>
    `;
  }
}

customElements.define('form-complete-page', FormCompletePage);

declare global {
  interface HTMLElementTagNameMap {
    'form-complete-page': FormCompletePage;
  }
}
