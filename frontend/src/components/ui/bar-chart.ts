import { LitElement, html, svg } from 'lit';
import type { ChartPoint } from './chart.types';

const W = 480;
const H = 200;
const PAD = { top: 20, right: 8, bottom: 28, left: 36 };
const TICKS = [0, 0.5, 1];

export class BarChart extends LitElement {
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

  #summary(data: ChartPoint[]): string {
    return data.map((point) => `${point.label}: ${this.#format(point.value)}`).join(', ');
  }

  protected render() {
    const data = this.data ?? [];
    if (data.length === 0) return html`<p class="text-sm text-muted">Sin datos.</p>`;

    const max = Math.max(...data.map((point) => point.value), 1);
    const plotW = W - PAD.left - PAD.right;
    const plotH = H - PAD.top - PAD.bottom;
    const slot = plotW / data.length;
    const barW = Math.min(40, slot * 0.6);

    return html`
      <svg viewBox="0 0 ${W} ${H}" class="block h-auto w-full" role="img" aria-label=${this.#summary(data)}>
        ${TICKS.map((tick) => {
          const y = PAD.top + plotH * (1 - tick);
          return svg`
            <line
              x1=${PAD.left}
              y1=${y}
              x2=${W - PAD.right}
              y2=${y}
              stroke="var(--border-subtle)"
              stroke-width="1"
              stroke-dasharray=${tick === 0 ? '0' : '2 3'}
            ></line>
            <text x=${PAD.left - 6} y=${y + 3} text-anchor="end" font-size="10" fill="var(--fg-muted)">
              ${Math.round(max * tick)}
            </text>
          `;
        })}
        ${data.map((point, index) => {
          const height = (point.value / max) * plotH;
          const x = PAD.left + slot * index + (slot - barW) / 2;
          const y = PAD.top + plotH - height;
          return svg`
            <g>
              <rect x=${x} y=${y} width=${barW} height=${height} fill="var(--accent)">
                <title>${point.label}: ${this.#format(point.value)}</title>
              </rect>
              <text x=${x + barW / 2} y=${y - 4} text-anchor="middle" font-size="10" fill="var(--fg-primary)">
                ${this.#format(point.value)}
              </text>
              <text x=${x + barW / 2} y=${H - PAD.bottom + 15} text-anchor="middle" font-size="10" fill="var(--fg-muted)">
                ${point.label}
              </text>
            </g>
          `;
        })}
      </svg>
    `;
  }
}

customElements.define('bar-chart', BarChart);

declare global {
  interface HTMLElementTagNameMap {
    'bar-chart': BarChart;
  }
}
