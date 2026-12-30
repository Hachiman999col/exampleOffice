import { LitElement, html } from 'lit';
import type { Feature, FeatureCollection, Geometry } from 'geojson';
import * as L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  COLOMBIA_DEPARTMENTS,
  type ColombiaDepartment,
} from '../../../shared/core/constants/colombia-departments';

interface DepartmentProperties {
  divipola_dep: string;
  area_km2: number;
}

type SelectedDepartment = ColombiaDepartment & { areaKm2: number };

const AREA_FORMAT = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 });

export class ColombiaMap extends LitElement {
  static properties = {
    status: { state: true },
    selected: { state: true },
  };

  status: 'loading' | 'ready' | 'error' = 'loading';
  selected: SelectedDepartment | null = null;

  #map?: L.Map;
  #layers = new Map<string, L.Path>();
  #resizeObserver?: ResizeObserver;

  // Render in light DOM so Tailwind classes and theme tokens apply.
  protected createRenderRoot(): HTMLElement {
    return this;
  }

  protected render() {
    const selected = this.selected;

    return html`
      <div class="leaflet-map colombia-map grid gap-4 md:grid-cols-[minmax(0,1fr)_17rem]">
        <div
          class="colombia-map-canvas relative z-0 h-96 w-full border border-line"
          role="application"
          aria-label="Mapa de departamentos de Colombia"
        ></div>

        <aside class="flex flex-col border border-line bg-base p-4" aria-live="polite">
          ${this.status === 'error'
            ? html`
                <p class="text-sm text-muted" role="alert">
                  No se pudo cargar el mapa de Colombia.
                </p>
              `
            : selected
              ? html`
                  <p class="text-xs text-muted">Departamento</p>
                  <h3 class="mt-1 text-lg font-bold text-fg">${selected.name}</h3>
                  <dl class="mt-4 space-y-3 text-sm">
                    <div>
                      <dt class="text-xs text-muted">Capital</dt>
                      <dd class="text-fg">${selected.capital}</dd>
                    </div>
                    <div>
                      <dt class="text-xs text-muted">Región</dt>
                      <dd class="text-fg">${selected.region}</dd>
                    </div>
                    <div>
                      <dt class="text-xs text-muted">Área</dt>
                      <dd class="text-fg">${AREA_FORMAT.format(selected.areaKm2)} km²</dd>
                    </div>
                  </dl>
                  <button type="button" class="btn mt-4 self-start text-xs" @click=${this.#clearSelection}>
                    Quitar selección
                  </button>
                `
              : html`
                  <h3 class="text-sm font-bold text-fg">Departamentos</h3>
                  <p class="mt-2 text-sm text-muted">
                    ${this.status === 'loading'
                      ? 'Cargando mapa…'
                      : 'Selecciona un departamento en el mapa para ver su información.'}
                  </p>
                `}
        </aside>
      </div>
    `;
  }

  protected async firstUpdated() {
    const container = this.querySelector<HTMLElement>('.colombia-map-canvas');
    if (!container) return;

    this.#map = L.map(container, {
      attributionControl: false,
      center: [4.5, -74],
      zoom: 5,
      scrollWheelZoom: false,
      zoomSnap: 0.25,
    });

    if (typeof ResizeObserver !== 'undefined') {
      this.#resizeObserver = new ResizeObserver(() => this.#map?.invalidateSize());
      this.#resizeObserver.observe(container);
    }

    await this.#loadDepartments();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.#resizeObserver?.disconnect();
    this.#resizeObserver = undefined;
    this.#map?.remove();
    this.#map = undefined;
    this.#layers.clear();
  }

  #clearSelection = () => {
    this.selected = null;
    this.#syncSelection();
  };

  async #loadDepartments() {
    try {
      const response = await fetch(`${import.meta.env.BASE_URL}data/colombia-departments.geojson`);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = (await response.json()) as FeatureCollection<Geometry, DepartmentProperties>;
      if (!this.#map) return;

      this.#renderDepartments(data);
      this.status = 'ready';
    } catch (error) {
      console.error('No se pudo cargar el mapa de Colombia', error);
      this.status = 'error';
    }
  }

  #renderDepartments(data: FeatureCollection<Geometry, DepartmentProperties>) {
    if (!this.#map) return;

    const geoLayer = L.geoJSON(data, { style: { weight: 1 } }).addTo(this.#map);

    geoLayer.eachLayer((item) => {
      if (!(item instanceof L.Path)) return;

      const feature = (item as L.Path & { feature?: Feature<Geometry, DepartmentProperties> }).feature;
      const props = feature?.properties;
      if (!props) return;

      const code = String(props.divipola_dep).padStart(2, '0');
      const meta = COLOMBIA_DEPARTMENTS[code];
      if (!meta) return;

      const areaKm2 = Number(props.area_km2);
      this.#layers.set(code, item);
      item.bindTooltip(meta.name, { sticky: true });
      item.on('click', () => this.#select(code, areaKm2));

      const element = item.getElement() as SVGElement | undefined;
      if (!element) return;

      element.classList.add('colombia-department');
      element.setAttribute('role', 'button');
      element.setAttribute('aria-label', meta.name);
      element.tabIndex = 0;
      element.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        this.#select(code, areaKm2);
      });
    });

    const bounds = geoLayer.getBounds();
    if (bounds.isValid()) this.#map.fitBounds(bounds, { padding: [16, 16] });
  }

  #select(code: string, areaKm2: number) {
    const meta = COLOMBIA_DEPARTMENTS[code];
    if (!meta) return;

    this.selected = { code, ...meta, areaKm2 };
    this.#syncSelection();
  }

  #syncSelection() {
    for (const [code, layer] of this.#layers) {
      layer.getElement()?.classList.toggle('is-selected', code === this.selected?.code);
    }
  }
}

customElements.define('colombia-map', ColombiaMap);

declare global {
  interface HTMLElementTagNameMap {
    'colombia-map': ColombiaMap;
  }
}
