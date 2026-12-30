import type {
  FormAnswers,
  FormInput,
  FormSection,
  FormTree,
} from '../../../shared/core/api/types';
import { optionLabel } from '../../../shared/core/constants/colombia-options';

export interface AnswerRow {
  input: FormInput;
  display: string;
}

export interface AnswerSection {
  section: FormSection;
  rows: AnswerRow[];
}

export function formatAnswerValue(input: FormInput, value: unknown): string {
  if (value === undefined || value === null || value === '') return '—';
  if (input.type === 'checkbox') return value ? 'Sí' : 'No';
  if (input.type === 'file') {
    if (Array.isArray(value)) {
      return value.length === 0 ? '—' : `${value.length} archivo(s) adjunto(s)`;
    }
    return 'Archivo adjunto';
  }
  if (input.type === 'select') {
    const text = String(value);
    return input.optionParam ? optionLabel(input.optionParam, text) : text;
  }
  if (Array.isArray(value)) {
    if (value.every((item) => typeof item !== 'object' || item === null)) {
      return value.map(String).join(', ');
    }
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
  if (typeof value === 'object') {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
  return String(value);
}

/** Organizes the answers by form section using each input label. */
export function buildAnswerSections(
  form: FormTree | null,
  answers: FormAnswers | null,
): AnswerSection[] {
  if (!form) return [];
  const values = answers?.values ?? {};
  return (form.sections ?? [])
    .filter((section) => section.active !== false)
    .map((section) => ({
      section,
      rows: (section.inputs ?? [])
        .filter((input) => input.active !== false)
        .map((input) => ({
          input,
          display: formatAnswerValue(input, values[input.name]),
        })),
    }));
}
