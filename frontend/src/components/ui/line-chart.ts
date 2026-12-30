import { LitElement, html, svg } from 'lit';
import type { ChartPoint } from './chart.types';

const W = 480;
const H = 200;
const PAD = { top: 20, right: 12, bottom: 28, left: 36 };
const TICKS = [0, 0.5, 1];

export class LineChart extends LitElement {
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
    const step = data.length > 1 ? plotW / (data.length - 1) : 0;
    const labelEvery = Math.ceil(data.length / 7);

    const points = data.map((point, index) => ({
      label: point.label,
      value: point.value,
      x: PAD.left + (data.length > 1 ? step * index : plotW / 2),
      y: PAD.top + plotH * (1 - point.value / max),
    }));

    const polyline = points.map((point) => `${point.x},${point.y}`).join(' ');
    const baseY = PAD.top + plotH;
    const area = `${PAD.left},${baseY} ${polyline} ${points[points.length - 1].x},${baseY}`;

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

        <polygon points=${area} fill="var(--accent)" opacity="0.08"></polygon>
        <polyline points=${polyline} fill="none" stroke="var(--accent)" stroke-width="1.5"></polyline>

        ${points.map(
          (point, index) => svg`
            <g>
              <rect
                x=${point.x - 2.5}
                y=${point.y - 2.5}
                width="5"
                height="5"
                fill="var(--bg-surface)"
                stroke="var(--accent)"
                stroke-width="1.5"
              >
                <title>${point.label}: ${this.#format(point.value)}</title>
              </rect>
              ${index % labelEvery === 0
                ? svg`<text x=${point.x} y=${H - PAD.bottom + 15} text-anchor="middle" font-size="10" fill="var(--fg-muted)">${point.label}</text>`
                : ''}
            </g>
          `,
        )}
      </svg>
    `;
  }
}

customElements.define('line-chart', LineChart);

declare global {
  interface HTMLElementTagNameMap {
    'line-chart': LineChart;
  }
}
