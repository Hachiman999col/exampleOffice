import { LitElement, html, nothing, type PropertyValues } from 'lit';
import { live } from 'lit/directives/live.js';
import { repeat } from 'lit/directives/repeat.js';
import { createSignal, type Signal, type Unsubscribe } from '../../shared/context/signal';
import { isEmail } from '../../shared/validations/email';
import type {
  AutocompleteField,
  EmailField,
  FieldDef,
  FieldPath,
  FormValues,
  ListField,
  PasswordField,
  TitleField,
} from './form.types';

const INPUT_CLASS = 'field-input text-sm';

let formCounter = 0;

function getIn(target: unknown, path: FieldPath): unknown {
  let current: unknown = target;
  for (const key of path) {
    if (current === null || current === undefined) return undefined;
    current = (current as Record<string | number, unknown>)[key];
  }
  return current;
}

function setIn<T>(target: T, path: FieldPath, value: unknown): T {
  if (path.length === 0) return value as T;

  const [head, ...rest] = path;

  if (Array.isArray(target)) {
    const copy = [...target];
    const index = head as number;
    copy[index] = setIn(copy[index], rest, value);
    return copy as unknown as T;
  }

  const source = (target ?? {}) as Record<string, unknown>;
  return {
    ...source,
    [head as string]: setIn(source[head as string], rest, value),
  } as T;
}

function defaultForField(field: FieldDef): unknown {
  switch (field.type) {
    case 'text':
    case 'email':
    case 'password':
    case 'textarea':
    case 'select':
    case 'autocomplete':
      return field.defaultValue ?? '';
    case 'date':
      return field.defaultValue ?? '';
    case 'number':
      return field.defaultValue ?? null;
    case 'checkbox':
      return field.defaultValue ?? false;
    case 'file':
      return field.multiple ? [] : null;
    case 'list':
      return field.defaultValue ?? [];
    case 'title':
    case 'separator':
      return undefined;
  }
}

function defaultItem(itemFields: FieldDef[]): FormValues {
  const item: FormValues = {};
  for (const field of itemFields) {
    if (field.type === 'title' || field.type === 'separator') continue;
    item[field.name] = defaultForField(field);
  }
  return item;
}

function defaultValues(fields: FieldDef[]): FormValues {
  const values: FormValues = {};
  for (const field of fields) {
    if (field.type === 'title' || field.type === 'separator') continue;
    values[field.name] = defaultForField(field);
  }
  return values;
}

export class FormTemplate extends LitElement {
  static properties = {
    fields: { attribute: false },
    signal: { attribute: false },
    errors: { attribute: false },
    submitLabel: { attribute: 'submit-label' },
  };

  fields: FieldDef[] = [];
  signal?: Signal<FormValues>;
  /** Field errors keyed by field name. */
  errors: Record<string, string> = {};
  submitLabel?: string;

  #ownSignal?: Signal<FormValues>;
  #subscribedSignal?: Signal<FormValues>;
  #unsubscribe?: Unsubscribe;
  #initialized = false;
  #openAutocomplete: string | null = null;
  #revealedPasswords = new Set<string>();
  #rawNumbers = new Map<string, string>();
  #uid = ++formCounter;

  // Render in light DOM so Tailwind classes apply.
  protected createRenderRoot(): HTMLElement {
    return this;
  }

  get formSignal(): Signal<FormValues> {
    return this.#getSignal();
  }

  get values(): FormValues {
    return this.#getSignal().get();
  }

  reset(): void {
    this.#rawNumbers.clear();
    this.#openAutocomplete = null;
    this.#getSignal().set(defaultValues(this.fields));
  }

  protected willUpdate(changed: PropertyValues<this>) {
    if (!this.#initialized || changed.has('fields') || changed.has('signal')) {
      this.#initialized = true;
      this.#ensureDefaults();
      this.#subscribe();
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.#unsubscribe?.();
    this.#unsubscribe = undefined;
    this.#subscribedSignal = undefined;
  }

  protected render() {
    return html`
      <form
        class="space-y-5"
        novalidate
        @submit=${(event: Event) => {
          event.preventDefault();
          this.dispatchEvent(
            new CustomEvent('form-submit', {
              detail: { values: this.values },
              bubbles: true,
              composed: true,
            }),
          );
        }}
      >
        ${this.fields.map((field, index) => this.#renderField(field, [], index))}
        ${this.submitLabel
          ? html`<button type="submit" class="btn btn-accent text-sm">${this.submitLabel}</button>`
          : nothing}
      </form>
    `;
  }

  #getSignal(): Signal<FormValues> {
    if (this.signal) return this.signal;
    if (!this.#ownSignal) this.#ownSignal = createSignal<FormValues>({});
    return this.#ownSignal;
  }

  #ensureDefaults() {
    const signal = this.#getSignal();
    const previous = signal.get();
    const next: FormValues = { ...previous };
    let changed = false;

    for (const [key, value] of Object.entries(defaultValues(this.fields))) {
      if (!(key in next)) {
        next[key] = value;
        changed = true;
      }
    }

    if (changed) signal.set(next);
  }

  #subscribe() {
    const signal = this.#getSignal();
    if (this.#subscribedSignal === signal) return;

    this.#unsubscribe?.();
    this.#subscribedSignal = signal;
    this.#unsubscribe = signal.subscribe((values) => {
      this.requestUpdate();
      this.dispatchEvent(
        new CustomEvent('form-change', {
          detail: { values },
          bubbles: true,
          composed: true,
        }),
      );
    });
  }

  #update(path: FieldPath, value: unknown) {
    this.#getSignal().set((previous) => setIn(previous, path, value));
  }

  #inputId(path: FieldPath): string {
    return `field-${this.#uid}-${path.join('-')}`;
  }

  #pathFor(field: FieldDef, base: FieldPath): FieldPath {
    return 'name' in field ? [...base, field.name] : base;
  }

  #renderField(field: FieldDef, base: FieldPath, key: number | string): unknown {
    switch (field.type) {
      case 'title':
        return this.#renderTitle(field);
      case 'separator':
        return html`<hr class="border-line" />`;
      case 'text':
        return this.#renderText(field, base);
      case 'email':
        return this.#renderEmail(field, base);
      case 'password':
        return this.#renderPassword(field, base);
      case 'number':
        return this.#renderNumber(field, base);
      case 'textarea':
        return this.#renderTextarea(field, base);
      case 'select':
        return this.#renderSelect(field, base);
      case 'autocomplete':
        return this.#renderAutocomplete(field, base);
      case 'checkbox':
        return this.#renderCheckbox(field, base);
      case 'file':
        return this.#renderFile(field, base);
      case 'date':
        return this.#renderDate(field, base);
      case 'list':
        return this.#renderList(field, base, key);
    }
  }

  #renderTitle(field: TitleField) {
    const cls =
      field.level === 3
        ? 'text-xl font-bold text-fg'
        : field.level === 4
          ? 'text-base font-bold text-fg'
          : 'text-2xl font-bold text-fg';

    if (field.level === 3) return html`<h3 class=${cls}>${field.text}</h3>`;
    if (field.level === 4) return html`<h4 class=${cls}>${field.text}</h4>`;
    return html`<h2 class=${cls}>${field.text}</h2>`;
  }

  #wrap(field: { name: string; label?: string; hint?: string }, control: unknown, controlId: string) {
    const error = this.errors[field.name];
    return html`
      <div class="flex flex-col gap-1.5">
        <label class="text-sm text-muted" for=${controlId}>
          ${field.label ?? field.name}
        </label>
        ${control}
        ${field.hint ? html`<p class="text-xs text-muted">${field.hint}</p>` : nothing}
        ${error
          ? html`<p class="text-xs text-accent" role="alert">${error}</p>`
          : nothing}
      </div>
    `;
  }

  #renderText(field: Extract<FieldDef, { type: 'text' }>, base: FieldPath) {
    const path = this.#pathFor(field, base);
    const id = this.#inputId(path);
    const value = (getIn(this.#getSignal().get(), path) as string | undefined) ?? '';

    return this.#wrap(
      field,
      html`
        <input
          id=${id}
          class=${INPUT_CLASS}
          type="text"
          inputmode=${field.inputMode ?? nothing}
          maxlength=${field.maxLength ?? nothing}
          placeholder=${field.placeholder ?? ''}
          ?disabled=${field.disabled ?? false}
          .value=${live(value)}
          @input=${(event: Event) => this.#update(path, (event.target as HTMLInputElement).value)}
        />
      `,
      id,
    );
  }

  #renderEmail(field: EmailField, base: FieldPath) {
    const path = this.#pathFor(field, base);
    const id = this.#inputId(path);
    const value = (getIn(this.#getSignal().get(), path) as string | undefined) ?? '';
    const trimmed = value.trim();
    const valid = isEmail(trimmed);
    const status = trimmed === '' ? 'empty' : valid ? 'valid' : 'invalid';
    const message =
      status === 'valid'
        ? (field.validMessage ?? 'Correo válido.')
        : status === 'invalid'
          ? (field.invalidMessage ?? 'Correo no válido.')
          : (field.emptyMessage ?? 'Escribe un correo.');

    return html`
      <div class="flex flex-col gap-1.5">
        <label class="text-sm text-muted" for=${id}>${field.label ?? field.name}</label>
        <input
          id=${id}
          class="field-input text-sm ${status === 'invalid' ? 'border-accent' : ''}"
          type="email"
          inputmode="email"
          autocomplete="email"
          placeholder=${field.placeholder ?? ''}
          ?disabled=${field.disabled ?? false}
          aria-invalid=${status === 'invalid'}
          aria-describedby=${`${id}-message`}
          .value=${live(value)}
          @input=${(event: Event) => this.#update(path, (event.target as HTMLInputElement).value)}
        />
        ${field.hint ? html`<p class="text-xs text-muted">${field.hint}</p>` : nothing}
        <p
          id=${`${id}-message`}
          class="text-xs ${status === 'invalid' ? 'text-accent' : 'text-muted'}"
          aria-live="polite"
        >
          ${message}
        </p>
        ${this.errors[field.name]
          ? html`<p class="text-xs text-accent" role="alert">${this.errors[field.name]}</p>`
          : nothing}
      </div>
    `;
  }

  #renderPassword(field: PasswordField, base: FieldPath) {
    const path = this.#pathFor(field, base);
    const id = this.#inputId(path);
    const value = (getIn(this.#getSignal().get(), path) as string | undefined) ?? '';
    const toggle = field.showToggle ?? true;
    const revealed = toggle && this.#revealedPasswords.has(id);

    return this.#wrap(
      field,
      html`
        <div class="relative">
          <input
            id=${id}
            class="field-input text-sm ${toggle ? 'pr-10' : ''}"
            type=${revealed ? 'text' : 'password'}
            autocomplete=${field.autocomplete ?? 'current-password'}
            placeholder=${field.placeholder ?? ''}
            ?disabled=${field.disabled ?? false}
            .value=${live(value)}
            @input=${(event: Event) => this.#update(path, (event.target as HTMLInputElement).value)}
          />
          ${toggle
            ? html`
                <button
                  type="button"
                  class="absolute inset-y-0 right-0 flex w-10 cursor-pointer items-center justify-center text-muted hover:text-accent"
                  aria-label=${revealed ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  aria-pressed=${revealed}
                  title=${revealed ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  @click=${() => {
                    if (this.#revealedPasswords.has(id)) {
                      this.#revealedPasswords.delete(id);
                    } else {
                      this.#revealedPasswords.add(id);
                    }
                    this.requestUpdate();
                  }}
                >
                  ${this.#eyeIcon(revealed)}
                </button>
              `
            : nothing}
        </div>
      `,
      id,
    );
  }

  #eyeIcon(visible: boolean) {
    return visible
      ? html`
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            width="16"
            height="16"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
            stroke-linecap="square"
            aria-hidden="true"
          >
            <path d="M3 3l18 18" />
            <path d="M10.6 5.1A10.7 10.7 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4" />
            <path d="M6.6 6.6C3.8 8.4 2 12 2 12s3.5 7 10 7a10 10 0 0 0 5.4-1.6" />
            <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
          </svg>
        `
      : html`
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            width="16"
            height="16"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
            stroke-linecap="square"
            aria-hidden="true"
          >
            <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        `;
  }

  #renderNumber(field: Extract<FieldDef, { type: 'number' }>, base: FieldPath) {
    const path = this.#pathFor(field, base);
    const id = this.#inputId(path);
    const stored = getIn(this.#getSignal().get(), path);
    // Keep the raw text while typing so partial input like "1." or "-" is not erased.
    const raw =
      this.#rawNumbers.get(id) ?? (stored === null || stored === undefined ? '' : String(stored));

    return this.#wrap(
      field,
      html`
        <input
          id=${id}
          class=${INPUT_CLASS}
          type="number"
          inputmode="decimal"
          placeholder=${field.placeholder ?? ''}
          ?disabled=${field.disabled ?? false}
          .value=${live(raw)}
          min=${field.min ?? nothing}
          max=${field.max ?? nothing}
          step=${field.step ?? nothing}
          @input=${(event: Event) => {
            const text = (event.target as HTMLInputElement).value;
            this.#rawNumbers.set(id, text);
            if (text === '') {
              this.#update(path, null);
              return;
            }
            const parsed = Number(text);
            if (Number.isFinite(parsed)) this.#update(path, parsed);
          }}
          @blur=${() => {
            if (this.#rawNumbers.delete(id)) this.requestUpdate();
          }}
        />
      `,
      id,
    );
  }

  #renderDate(field: Extract<FieldDef, { type: 'date' }>, base: FieldPath) {
    const path = this.#pathFor(field, base);
    const id = this.#inputId(path);
    const value = (getIn(this.#getSignal().get(), path) as string | undefined) ?? '';

    return this.#wrap(
      field,
      html`
        <input
          id=${id}
          class=${INPUT_CLASS}
          type="date"
          ?disabled=${field.disabled ?? false}
          .value=${live(value)}
          min=${field.min ?? nothing}
          max=${field.max ?? nothing}
          @input=${(event: Event) => this.#update(path, (event.target as HTMLInputElement).value)}
        />
      `,
      id,
    );
  }

  #renderTextarea(field: Extract<FieldDef, { type: 'textarea' }>, base: FieldPath) {
    const path = this.#pathFor(field, base);
    const id = this.#inputId(path);
    const value = (getIn(this.#getSignal().get(), path) as string | undefined) ?? '';

    return this.#wrap(
      field,
      html`
        <textarea
          id=${id}
          class=${INPUT_CLASS}
          rows=${field.rows ?? 3}
          placeholder=${field.placeholder ?? ''}
          ?disabled=${field.disabled ?? false}
          .value=${live(value)}
          @input=${(event: Event) => this.#update(path, (event.target as HTMLTextAreaElement).value)}
        ></textarea>
      `,
      id,
    );
  }

  #renderSelect(field: Extract<FieldDef, { type: 'select' }>, base: FieldPath) {
    const path = this.#pathFor(field, base);
    const id = this.#inputId(path);
    const value = (getIn(this.#getSignal().get(), path) as string | undefined) ?? '';

    return this.#wrap(
      field,
      html`
        <select
          id=${id}
          class=${INPUT_CLASS}
          ?disabled=${field.disabled ?? false}
          @change=${(event: Event) => this.#update(path, (event.target as HTMLSelectElement).value)}
        >
          <option value="" ?selected=${value === ''}>${field.placeholder ?? 'Selecciona una opción'}</option>
          ${field.options.map(
            (option) =>
              html`<option value=${option.value} ?selected=${option.value === value}>${option.label}</option>`,
          )}
        </select>
      `,
      id,
    );
  }

  #renderAutocomplete(field: AutocompleteField, base: FieldPath) {
    const path = this.#pathFor(field, base);
    const id = this.#inputId(path);
    const value = (getIn(this.#getSignal().get(), path) as string | undefined) ?? '';
    const selected = field.options.find((option) => option.value === value);
    const display = selected ? selected.label : value;
    const query = value.toLowerCase();
    const matches = field.options.filter((option) => option.label.toLowerCase().includes(query));
    const isOpen = this.#openAutocomplete === id;

    return this.#wrap(
      field,
      html`
        <div class="relative">
          <input
            id=${id}
            class=${INPUT_CLASS}
            type="text"
            autocomplete="off"
            role="combobox"
            aria-expanded=${isOpen}
            placeholder=${field.placeholder ?? ''}
            ?disabled=${field.disabled ?? false}
            .value=${live(display)}
            @focus=${() => {
              this.#openAutocomplete = id;
              this.requestUpdate();
            }}
            @input=${(event: Event) => {
              this.#openAutocomplete = id;
              this.#update(path, (event.target as HTMLInputElement).value);
            }}
            @blur=${() => {
              this.#openAutocomplete = null;
              this.requestUpdate();
            }}
          />
          ${isOpen && matches.length > 0
            ? html`
                <ul
                  class="absolute z-10 mt-1 max-h-48 w-full overflow-auto border border-line bg-surface py-1"
                >
                  ${matches.map(
                    (option) => html`
                      <li>
                        <button
                          type="button"
                          class="block w-full cursor-pointer px-3 py-1.5 text-left text-sm text-fg hover:bg-base hover:text-accent ${option.value ===
                          value
                            ? 'font-bold text-accent'
                            : ''}"
                          @mousedown=${(event: Event) => event.preventDefault()}
                          @click=${() => {
                            this.#update(path, option.value);
                            this.#openAutocomplete = null;
                            this.requestUpdate();
                          }}
                        >
                          ${option.label}
                        </button>
                      </li>
                    `,
                  )}
                </ul>
              `
            : nothing}
        </div>
      `,
      id,
    );
  }

  #renderCheckbox(field: Extract<FieldDef, { type: 'checkbox' }>, base: FieldPath) {
    const path = this.#pathFor(field, base);
    const id = this.#inputId(path);
    const checked = Boolean(getIn(this.#getSignal().get(), path));

    return html`
      <div class="flex flex-col gap-1.5">
        <label class="flex cursor-pointer items-start gap-2 text-sm text-fg" for=${id}>
          <input
            id=${id}
            class="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-[var(--accent)]"
            type="checkbox"
            ?checked=${checked}
            ?disabled=${field.disabled ?? false}
            @change=${(event: Event) => this.#update(path, (event.target as HTMLInputElement).checked)}
          />
          <span>${field.label ?? field.name}</span>
        </label>
        ${field.hint ? html`<p class="text-xs text-muted">${field.hint}</p>` : nothing}
        ${this.errors[field.name]
          ? html`<p class="text-xs text-accent" role="alert">${this.errors[field.name]}</p>`
          : nothing}
      </div>
    `;
  }

  #renderFile(field: Extract<FieldDef, { type: 'file' }>, base: FieldPath) {
    const path = this.#pathFor(field, base);
    const id = this.#inputId(path);
    const multiple = field.multiple ?? false;
    const value = getIn(this.#getSignal().get(), path);
    const describe = (item: unknown): string => {
      if (item instanceof File) return item.name;
      if (typeof item === 'string' && item) return 'Archivo cargado';
      return '';
    };
    const namesList: string[] = Array.isArray(value)
      ? value.map(describe).filter(Boolean)
      : value
        ? [describe(value)].filter(Boolean)
        : [];
    const hasFiles = namesList.length > 0;
    const names = namesList.join(', ');

    return this.#wrap(
      field,
      html`
        <input
          id=${id}
          class="peer sr-only"
          type="file"
          accept=${field.accept ?? nothing}
          ?multiple=${multiple}
          ?disabled=${field.disabled ?? false}
          @change=${(event: Event) => {
            const list = (event.target as HTMLInputElement).files;
            const selected = list ? Array.from(list) : [];
            this.#update(path, multiple ? selected : (selected[0] ?? null));
          }}
        />
        <div class="flex flex-col items-start gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          <label
            for=${id}
            class="btn inline-flex items-center text-sm ${field.disabled
              ? 'pointer-events-none opacity-50'
              : 'cursor-pointer'} peer-focus-visible:outline peer-focus-visible:outline-1 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--accent)]"
          >
            ${hasFiles ? 'Cambiar archivo' : 'Seleccionar archivo'}
          </label>
          <span
            class="min-w-0 break-words text-xs sm:text-sm ${hasFiles ? 'text-fg' : 'text-muted'}"
          >
            ${hasFiles ? names : 'Ningún archivo seleccionado'}
          </span>
        </div>
      `,
      id,
    );
  }

  #renderList(field: ListField, base: FieldPath, key: number | string) {
    const path = this.#pathFor(field, base);
    const items = (getIn(this.#getSignal().get(), path) as FormValues[] | undefined) ?? [];
    const min = field.min ?? 0;
    const atMax = field.max !== undefined && items.length >= field.max;

    return html`
      <fieldset class="space-y-3 border border-line bg-surface p-4">
        <legend class="px-1 text-sm text-fg">${field.label ?? field.name}</legend>
        ${field.hint ? html`<p class="text-xs text-muted">${field.hint}</p>` : nothing}
        ${items.length === 0 ? html`<p class="text-sm text-muted">Sin elementos.</p>` : nothing}
        ${repeat(
          items,
          (_item, index) => `${key}-${index}`,
          (_item, index) => html`
            <div class="space-y-3 border border-line bg-base p-3" data-index=${index}>
              <div class="flex items-center justify-between">
                <span class="text-xs font-bold text-muted">
                  ${field.itemLabel ?? 'Elemento'} ${index + 1}
                </span>
                <button
                  type="button"
                  class="cursor-pointer text-xs text-muted hover:text-accent disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:text-muted"
                  ?disabled=${items.length <= min}
                  @click=${() => this.#removeItem(field, path, index)}
                >
                  Quitar
                </button>
              </div>
              ${field.itemFields.map((itemField, fieldIndex) =>
                this.#renderField(itemField, [...path, index], fieldIndex),
              )}
            </div>
          `,
        )}
        <button
          type="button"
          class="btn btn-accent text-sm"
          ?disabled=${atMax}
          @click=${() => this.#addItem(field, path)}
        >
          ${field.addLabel ?? 'Agregar'}
        </button>
      </fieldset>
    `;
  }

  #addItem(field: ListField, path: FieldPath) {
    const current = (getIn(this.#getSignal().get(), path) as FormValues[] | undefined) ?? [];
    if (field.max !== undefined && current.length >= field.max) return;
    this.#update(path, [...current, defaultItem(field.itemFields)]);
  }

  #removeItem(field: ListField, path: FieldPath, index: number) {
    const current = (getIn(this.#getSignal().get(), path) as FormValues[] | undefined) ?? [];
    if (current.length <= (field.min ?? 0)) return;
    this.#update(
      path,
      current.filter((_item, itemIndex) => itemIndex !== index),
    );
  }
}

customElements.define('form-template', FormTemplate);

declare global {
  interface HTMLElementTagNameMap {
    'form-template': FormTemplate;
  }
}
