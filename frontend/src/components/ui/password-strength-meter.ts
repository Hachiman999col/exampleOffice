import { LitElement, html } from 'lit';
import { passwordStrength, type PasswordStrengthScore } from '../../shared/validations/password';

const BAR_COLOR: Record<PasswordStrengthScore, string> = {
  1: 'bg-red-500',
  2: 'bg-orange-500',
  3: 'bg-yellow-500',
  4: 'bg-green-500',
};

const TEXT_COLOR: Record<PasswordStrengthScore, string> = {
  1: 'text-red-500',
  2: 'text-orange-500',
  3: 'text-yellow-500',
  4: 'text-green-500',
};

export class PasswordStrengthMeter extends LitElement {
  static properties = {
    password: { attribute: false },
  };

  password = '';

  // Render in light DOM so Tailwind classes apply.
  protected createRenderRoot(): HTMLElement {
    return this;
  }

  protected render() {
    const { score, label } = passwordStrength(this.password);
    const barColor = score === 0 ? '' : BAR_COLOR[score];
    const textColor = score === 0 ? 'text-muted' : TEXT_COLOR[score];

    return html`
      <div class="flex flex-col gap-1.5">
        <div
          class="grid grid-cols-4 gap-1"
          role="meter"
          aria-label="Seguridad de la contraseña"
          aria-valuemin="0"
          aria-valuemax="4"
          aria-valuenow=${score}
          aria-valuetext=${label || 'Sin contraseña'}
        >
          ${([1, 2, 3, 4] as const).map(
            (bar) =>
              html`<span class="h-1.5 ${bar <= score ? barColor : 'bg-line'}"></span>`,
          )}
        </div>
        <p class="text-xs ${textColor}" aria-live="polite">
          ${score > 0 ? label : 'Escribe una contraseña.'}
        </p>
      </div>
    `;
  }
}

customElements.define('password-strength-meter', PasswordStrengthMeter);

declare global {
  interface HTMLElementTagNameMap {
    'password-strength-meter': PasswordStrengthMeter;
  }
}
