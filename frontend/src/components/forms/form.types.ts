export type Option = {
  label: string;
  value: string;
};

export interface BaseField {
  name: string;
  label?: string;
  hint?: string;
  disabled?: boolean;
}

export interface TextField extends BaseField {
  type: 'text';
  placeholder?: string;
  defaultValue?: string;
  inputMode?: 'text' | 'numeric';
  maxLength?: number;
}

export interface EmailField extends BaseField {
  type: 'email';
  placeholder?: string;
  defaultValue?: string;
  emptyMessage?: string;
  validMessage?: string;
  invalidMessage?: string;
}

export interface PasswordField extends BaseField {
  type: 'password';
  placeholder?: string;
  defaultValue?: string;
  /** Value of the input autocomplete attribute. Default: 'current-password'. */
  autocomplete?: string;
  /** Show the eye button that switches between password and text. Default: true. */
  showToggle?: boolean;
}

export interface NumberField extends BaseField {
  type: 'number';
  placeholder?: string;
  min?: number;
  max?: number;
  step?: number;
  defaultValue?: number | null;
}

export interface SelectField extends BaseField {
  type: 'select';
  options: Option[];
  placeholder?: string;
  defaultValue?: string;
}

export interface AutocompleteField extends BaseField {
  type: 'autocomplete';
  options: Option[];
  placeholder?: string;
  defaultValue?: string;
}

export interface TextareaField extends BaseField {
  type: 'textarea';
  placeholder?: string;
  rows?: number;
  defaultValue?: string;
}

export interface CheckboxField extends BaseField {
  type: 'checkbox';
  defaultValue?: boolean;
}

export interface FileField extends BaseField {
  type: 'file';
  accept?: string;
  multiple?: boolean;
}

export interface DateField extends BaseField {
  type: 'date';
  defaultValue?: string;
  min?: string;
  max?: string;
}

export interface TitleField {
  type: 'title';
  text: string;
  level?: 2 | 3 | 4;
}

export interface SeparatorField {
  type: 'separator';
}

export interface ListField extends BaseField {
  type: 'list';
  itemFields: FieldDef[];
  itemLabel?: string;
  addLabel?: string;
  min?: number;
  max?: number;
  defaultValue?: FormValues[];
}

export type FieldDef =
  | TextField
  | EmailField
  | PasswordField
  | NumberField
  | SelectField
  | AutocompleteField
  | TextareaField
  | CheckboxField
  | FileField
  | DateField
  | TitleField
  | SeparatorField
  | ListField;

export type FormValues = Record<string, unknown>;

export type FieldPath = (string | number)[];
