import { LitElement, html, svg } from 'lit';
import type { ChartPoint } from './chart.types';

const SIZE = 140;
const CENTER = SIZE / 2;
const RADIUS = 48;
const STROKE = 14;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
// One accent per theme: segments differ by opacity, not hue.
const OPACITIES = [1, 0.7, 0.45, 0.25, 0.15, 0.1];

export class DonutChart extends LitElement {
  static properties = {
    data: { attribute: false },
    unit: { type: String },
  };

  data: ChartPoint[] = [];
  unit = '';

  // Render in light DOM so Tailwind classes and theme tokens apply.
  protected createRenderRoot(): HTMLElement {
    return this;
  }

  #format(value: number): string {
    return `${value.toLocaleString('es')}${this.unit}`;
  }

  #summary(data: ChartPoint[], total: number): string {
    return data
      .map((point) => `${point.label}: ${this.#format(point.value)} (${this.#percent(point.value, total)}%)`)
      .join(', ');
  }

  #percent(value: number, total: number): number {
    return total > 0 ? Math.round((value / total) * 100) : 0;
  }

  protected render() {
    const data = (this.data ?? []).filter((point) => point.value > 0);
    const total = data.reduce((sum, point) => sum + point.value, 0);
    if (data.length === 0 || total === 0) {
      return html`<p class="text-sm text-muted">Sin datos.</p>`;
    }

    let offset = 0;
    const segments = data.map((point, index) => {
      const length = (point.value / total) * CIRCUMFERENCE;
      const segment = {
        point,
        opacity: OPACITIES[index % OPACITIES.length],
        dash: `${length} ${CIRCUMFERENCE - length}`,
        offset: -offset,
      };
      offset += length;
      return segment;
    });

    return html`
      <div class="flex flex-wrap items-center gap-6">
        <svg
          viewBox="0 0 ${SIZE} ${SIZE}"
          class="h-36 w-36 shrink-0"
          role="img"
          aria-label=${this.#summary(data, total)}
        >
          <circle
            cx=${CENTER}
            cy=${CENTER}
            r=${RADIUS}
            fill="none"
            stroke="var(--border-subtle)"
            stroke-width=${STROKE}
          ></circle>
          ${segments.map(
            (segment) => svg`
              <circle
                cx=${CENTER}
                cy=${CENTER}
                r=${RADIUS}
                fill="none"
                stroke="var(--accent)"
                stroke-opacity=${segment.opacity}
                stroke-width=${STROKE}
                stroke-dasharray=${segment.dash}
                stroke-dashoffset=${segment.offset}
                transform="rotate(-90 ${CENTER} ${CENTER})"
              >
                <title>${segment.point.label}: ${this.#format(segment.point.value)}</title>
              </circle>
            `,
          )}
          <text x=${CENTER} y=${CENTER - 2} text-anchor="middle" font-size="16" font-weight="700" fill="var(--fg-primary)">
            ${total.toLocaleString('es')}
          </text>
          <text x=${CENTER} y=${CENTER + 14} text-anchor="middle" font-size="9" fill="var(--fg-muted)">
            total${this.unit}
          </text>
        </svg>

        <ul class="flex min-w-[10rem] flex-1 flex-col gap-2">
          ${segments.map(
            (segment) => html`
              <li class="flex items-center justify-between gap-3 text-sm">
                <span class="flex items-center gap-2 text-fg">
                  <span
                    class="inline-block h-2.5 w-2.5 shrink-0 bg-accent"
                    style="opacity: ${segment.opacity}"
                    aria-hidden="true"
                  ></span>
                  ${segment.point.label}
                </span>
                <span class="text-muted">
                  ${this.#format(segment.point.value)} · ${this.#percent(segment.point.value, total)}%
                </span>
              </li>
            `,
          )}
        </ul>
      </div>
    `;
  }
}

customElements.define('donut-chart', DonutChart);

declare global {
  interface HTMLElementTagNameMap {
    'donut-chart': DonutChart;
  }
}
