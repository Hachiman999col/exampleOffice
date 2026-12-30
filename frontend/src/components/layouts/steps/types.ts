/** One step of the steps navigation. The number shown is the step position (1-based). */
export interface StepItem {
  /** Short name. Used for accessibility. */
  label?: string;
  /** Help text shown when hovering or focusing the step number. */
  tooltip?: string;
  /** Callback fired when the step number is clicked. Without it the step is not clickable. */
  onClick?: () => void;
}
