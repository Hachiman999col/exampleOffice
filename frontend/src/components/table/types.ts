import type { FieldDef } from '../forms/form.types';

export type StickyDirection = 'left' | 'right';

export interface TableColumn<T = Record<string, unknown>> {
  /** Field name in the row object. */
  key: string;
  /** Text shown in the column header. */
  label: string;
  /**
   * Custom content for the cell. Without it, the row value is shown as text.
   * Return a Lit template, `nothing`, or a string/number.
   */
  cell?: (value: unknown, row: T, index: number) => unknown;
  /** Extra classes for the body cells of this column. */
  stylecell?: string | ((value: unknown, row: T, index: number) => string | undefined);
  /** Keep the column pinned to a side while the table scrolls horizontally. */
  sticky?: boolean;
  /** Side where a sticky column is pinned. Default: 'left'. */
  direccionSticky?: StickyDirection;
}

/**
 * Field of the filter form (`filters` property of `data-table`).
 * Uses the same configuration as `form-template`.
 * - `text` and `email`: keep rows whose value contains the text (case-insensitive).
 * - `select` and `autocomplete`: keep rows whose value equals the option value.
 * - `checkbox`: when checked, keep rows with a true value.
 * - `number`: keep rows whose value equals the number.
 * An empty value does not filter.
 */
export type TableFilterField = Extract<
  FieldDef,
  { type: 'text' | 'email' | 'number' | 'select' | 'autocomplete' | 'checkbox' }
>;
