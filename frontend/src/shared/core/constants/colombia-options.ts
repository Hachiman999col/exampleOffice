import { DIVIPOLA_DEPARTMENTS, DIVIPOLA_MUNICIPALITIES } from './colombia-divipola';

export interface SelectOption {
  value: string;
  label: string;
}

export const DEPARTMENT_OPTIONS: SelectOption[] = DIVIPOLA_DEPARTMENTS.map((department) => ({
  value: department.code,
  label: department.name,
}));

export function municipalityOptions(departmentCode: string): SelectOption[] {
  if (!departmentCode) return [];
  return DIVIPOLA_MUNICIPALITIES.filter(
    (municipality) => municipality.departmentCode === departmentCode,
  ).map((municipality) => ({ value: municipality.code, label: municipality.name }));
}

/**
 * Options for a select input with `optionParam`. The public form cannot call
 * `/params`, so department and municipality use the copied DIVIPOLA catalog.
 */
export function paramOptions(
  optionParam: string | null | undefined,
  values: Record<string, unknown> = {},
): SelectOption[] {
  if (optionParam === 'department') return DEPARTMENT_OPTIONS;
  if (optionParam === 'municipality') {
    const departmentCode = String(
      values.departamento ?? values.department ?? values.departmentCode ?? '',
    );
    return municipalityOptions(departmentCode);
  }
  return [];
}

export function optionLabel(optionParam: string | null | undefined, value: string): string {
  if (optionParam === 'department') {
    return DIVIPOLA_DEPARTMENTS.find((department) => department.code === value)?.name ?? value;
  }
  if (optionParam === 'municipality') {
    return DIVIPOLA_MUNICIPALITIES.find((municipality) => municipality.code === value)?.name ?? value;
  }
  return value;
}
