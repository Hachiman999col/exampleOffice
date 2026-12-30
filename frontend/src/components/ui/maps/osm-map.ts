import { LitElement, html, type PropertyValues } from 'lit';
import * as L from 'leaflet';
import 'leaflet/dist/leaflet.css';

export interface MapMarker {
  lat: number;
  lng: number;
  label?: string;
}

const PIN_ICON = L.divIcon({
  className: 'osm-map-pin',
  html: `<svg width="26" height="34" viewBox="0 0 26 34" aria-hidden="true"><path d="M13 1C6.9 1 2 5.9 2 12c0 8 11 21 11 21s11-13 11-21c0-6.1-4.9-11-11-11Zm0 15a4 4 0 1 1 0-8 4 4 0 0 1 0 8Z" fill="var(--accent)" stroke="var(--bg-base)" stroke-width="1.5"/></svg>`,
  iconSize: [26, 34],
  iconAnchor: [13, 33],
  tooltipAnchor: [0, -30],
});

export class OsmMap extends LitElement {
  static properties = {
    center: { attribute: false },
    zoom: { type: Number },
    markers: { attribute: false },
  };

  /** Map center as [lat, lng]. Default: Madrid, Spain. */
  center: [number, number] = [40.4168, -3.7038];
  zoom = 13;
  markers: MapMarker[] = [];

  #map?: L.Map;
  #markerLayer?: L.LayerGroup;
  #resizeObserver?: ResizeObserver;

  // Render in light DOM so Tailwind classes and theme tokens apply.
  protected createRenderRoot(): HTMLElement {
    return this;
  }

  protected render() {
    return html`
      <div class="leaflet-map osm-map">
        <div id="map" class="relative z-0 h-72 w-full border border-line" role="application" aria-label="Mapa"></div>
      </div>
    `;
  }

  protected firstUpdated() {
    const container = this.querySelector<HTMLElement>('#map');
    if (!container) return;

    this.#map = L.map(container, {
      center: this.center,
      zoom: this.zoom,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>',
    }).addTo(this.#map);

    this.#markerLayer = L.layerGroup().addTo(this.#map);
    this.#renderMarkers();

    if (typeof ResizeObserver !== 'undefined') {
      this.#resizeObserver = new ResizeObserver(() => this.#map?.invalidateSize());
      this.#resizeObserver.observe(container);
    }
  }

  protected updated(changed: PropertyValues<this>) {
    if (!this.#map) return;
    if (changed.has('markers')) this.#renderMarkers();
    if (changed.has('center') || changed.has('zoom')) {
      this.#map.setView(this.center, this.zoom);
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.#resizeObserver?.disconnect();
    this.#resizeObserver = undefined;
    this.#map?.remove();
    this.#map = undefined;
    this.#markerLayer = undefined;
  }

  #renderMarkers() {
    if (!this.#markerLayer) return;
    this.#markerLayer.clearLayers();

    for (const marker of this.markers ?? []) {
      const layer = L.marker([marker.lat, marker.lng], {
        icon: PIN_ICON,
        title: marker.label ?? '',
      }).addTo(this.#markerLayer);

      if (marker.label) layer.bindTooltip(marker.label);
    }
  }
}

customElements.define('osm-map', OsmMap);

declare global {
  interface HTMLElementTagNameMap {
    'osm-map': OsmMap;
  }
}
