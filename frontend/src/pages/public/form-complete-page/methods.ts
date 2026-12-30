import type { FieldDef, FormValues } from '../../../components/forms/form.types';
import type {
  ApiFieldError,
  FormAnswers,
  FormInput,
  FormSection,
  FormTree,
  UpdateAnswersPayload,
} from '../../../shared/core/api/types';
import { paramOptions } from '../../../shared/core/constants/colombia-options';

export function activeSections(form: FormTree): FormSection[] {
  return (form.sections ?? []).filter((section) => section.active !== false);
}

export function activeInputs(section: FormSection): FormInput[] {
  return (section.inputs ?? []).filter((input) => input.active !== false);
}

function ruleNumber(input: FormInput, type: string): number | undefined {
  const rule = (input.nameValidations ?? []).find((item) => item.type === type);
  if (!rule) return undefined;
  const value = Number(rule.value);
  return Number.isFinite(value) ? value : undefined;
}

/** Converts a backend form section into `form-template` fields. */
export function buildFormFieldDefs(
  section: FormSection,
  values: FormValues = {},
): FieldDef[] {
  return activeInputs(section).map((input): FieldDef => {
    const base = {
      name: input.name,
      label: input.label || input.name,
      hint: input.description || undefined,
    };

    switch (input.type) {
      case 'email':
        return { ...base, type: 'email' };
      case 'number': {
        const fields: Extract<FieldDef, { type: 'number' }> = { ...base, type: 'number' };
        const min = ruleNumber(input, 'min');
        const max = ruleNumber(input, 'max');
        if (min !== undefined) fields.min = min;
        if (max !== undefined) fields.max = max;
        return fields;
      }
      case 'textarea':
        return { ...base, type: 'textarea', rows: 4 };
      case 'checkbox':
        return { ...base, type: 'checkbox' };
      case 'file':
        return { ...base, type: 'file' };
      case 'date':
        return { ...base, type: 'date' };
      case 'select':
        return {
          ...base,
          type: 'select',
          options: paramOptions(input.optionParam, values),
        };
      case 'text':
        return { ...base, type: 'text', maxLength: ruleNumber(input, 'maxLength') };
      default:
        return { ...base, type: 'text' };
    }
  });
}

export function defaultValuesForSection(
  section: FormSection,
  answersValues: Record<string, unknown> | undefined,
): FormValues {
  const source = answersValues ?? {};
  const result: FormValues = {};
  for (const input of activeInputs(section)) {
    if (input.name in source) {
      result[input.name] = source[input.name];
    } else if (input.type === 'checkbox') {
      result[input.name] = false;
    } else if (input.type === 'number' || input.type === 'file') {
      result[input.name] = null;
    } else {
      result[input.name] = '';
    }
  }
  return result;
}

export function sectionValues(section: FormSection, values: FormValues): FormValues {
  const result: FormValues = {};
  for (const input of activeInputs(section)) {
    result[input.name] = values[input.name];
  }
  return result;
}

/**
 * Uploads `File` values of a section and replaces them with the file UUID.
 * Existing string UUIDs are kept as they are.
 */
export async function resolveSectionFiles(
  section: FormSection,
  values: FormValues,
  upload: (file: File) => Promise<string>,
): Promise<FormValues> {
  const next: FormValues = { ...values };

  for (const input of activeInputs(section)) {
    if (input.type !== 'file') continue;
    const value = next[input.name];

    if (value instanceof File) {
      next[input.name] = await upload(value);
    } else if (Array.isArray(value)) {
      const resolved: string[] = [];
      for (const item of value as unknown[]) {
        if (item instanceof File) resolved.push(await upload(item));
        else if (typeof item === 'string' && item) resolved.push(item);
      }
      next[input.name] = resolved.length === 1 ? resolved[0] : resolved;
    }
  }

  return next;
}

export function mergeSectionValues(valuesBySection: FormValues[]): FormValues {
  return valuesBySection.reduce<FormValues>((all, values) => ({ ...all, ...values }), {});
}

export function mapSectionErrors(
  errors: ApiFieldError[],
  section: FormSection,
): Record<string, string> {
  const names = new Set(activeInputs(section).map((input) => input.name));
  const result: Record<string, string> = {};
  for (const error of errors) {
    if (!error.input || !names.has(error.input)) continue;
    if (inputHasError(result, error.input)) continue;
    result[error.input] = error.message || 'Dato no válido.';
  }
  return result;
}

function inputHasError(errors: Record<string, string>, name: string): boolean {
  return Object.prototype.hasOwnProperty.call(errors, name);
}

/** Index of the first section that contains an input with a server error. */
export function sectionIndexForErrors(
  sections: FormSection[],
  errors: ApiFieldError[],
): number {
  return sections.findIndex((section) => Object.keys(mapSectionErrors(errors, section)).length > 0);
}

export function buildFinishPayload(
  sections: FormSection[],
  valuesBySection: FormValues[],
): UpdateAnswersPayload {
  const merged: FormValues = {};
  sections.forEach((section, index) => {
    Object.assign(merged, sectionValues(section, valuesBySection[index] ?? {}));
  });
  return { values: merged, formStatus: 'finish' };
}

export function isAnswersFinished(answers: FormAnswers | null | undefined): boolean {
  return answers?.formStatus === 'finish';
}
