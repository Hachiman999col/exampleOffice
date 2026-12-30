import { LitElement, html, nothing } from 'lit';
import chevronRightOutline from 'heroicons/24/outline/chevron-right.svg?raw';
import '../../ui/icons/index';
import { currentPath, matchRoutes } from '../../../shared/context/router';
import { ROUTES } from '../../../shared/core/configs/routes';
import type { RouteConfig } from '../../../shared/core/types/router';
import type { Unsubscribe } from '../../../shared/context/signal';
import { isUuid } from '../../../shared/validations/uuid';

export interface BreadcrumbItem {
  label: string;
  href: string;
}

/** UUID values show only their first 10 characters. */
function formatParam(value: string): string {
  return isUuid(value) ? value.slice(0, 10) : value;
}

/** Replace `:param` tokens in a label and return the param names that were used. */
function formatLabel(label: string, params: Record<string, string>): { text: string; used: string[] } {
  const used: string[] = [];
  const text = label.replace(/:([A-Za-z0-9_]+)/g, (match, name: string) => {
    const value = params[name];
    if (value === undefined) return match;
    used.push(name);
    return formatParam(value);
  });
  return { text: text.trim(), used };
}

/**
 * Build the breadcrumb items for a path from the `label` of each matched route.
 * A `:param` segment in the route pattern adds its own item when the route
 * label does not use that param. UUID params show only their first 10 characters.
 * Private routes start with the home route.
 */
export function buildBreadcrumbs(path: string, routes: RouteConfig[] = ROUTES): BreadcrumbItem[] {
  const chain = matchRoutes(path, routes);
  if (!chain) return [];

  const items: BreadcrumbItem[] = [];

  for (const entry of chain) {
    const { text, used } = formatLabel(entry.route.label ?? '', entry.params);

    if (text) {
      const previous = items[items.length - 1];
      if (previous?.label !== text || previous.href !== entry.path) {
        items.push({ label: text, href: entry.path });
      }
    }

    for (const segment of entry.pattern.split('/')) {
      if (!segment.startsWith(':')) continue;
      const name = segment.slice(1);
      const value = entry.params[name];
      if (!value || used.includes(name)) continue;
      items.push({ label: formatParam(value), href: entry.path });
    }
  }

  if (chain[0]?.access === 'private' && items[0]?.href !== '/') {
    const homeLabel = (matchRoutes('/', routes) ?? [])
      .map((entry) => entry.route.label)
      .filter((label): label is string => Boolean(label))
      .at(-1);
    items.unshift({ label: homeLabel ?? 'Inicio', href: '/' });
  }

  return items;
}

export class RouteBreadcrumb extends LitElement {
  static properties = {
    path: { state: true },
  };

  path = currentPath.get();
  #unsubscribe?: Unsubscribe;

  // Render in light DOM so Tailwind classes and theme tokens apply.
  protected createRenderRoot(): HTMLElement {
    return this;
  }

  connectedCallback() {
    super.connectedCallback();
    this.path = currentPath.get();
    this.#unsubscribe = currentPath.subscribe((path) => {
      this.path = path;
    });
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.#unsubscribe?.();
    this.#unsubscribe = undefined;
  }

  protected render() {
    const items = buildBreadcrumbs(this.path);
    if (items.length === 0) return nothing;

    return html`
      <nav aria-label="Miga de pan" class="mb-4">
        <ol class="flex flex-wrap items-center gap-1.5 text-xs">
          ${items.map((item, index) => {
            const isLast = index === items.length - 1;
            return html`
              <li class="flex items-center gap-1.5">
                ${index > 0 ? html`<ui-icon .svg=${chevronRightOutline} size="sm"></ui-icon>` : nothing}
                ${isLast
                  ? html`<span class="font-bold text-fg" aria-current="page">${item.label}</span>`
                  : html`<a class="text-muted hover:text-accent hover:underline" href=${item.href}
                      >${item.label}</a
                    >`}
              </li>
            `;
          })}
        </ol>
      </nav>
    `;
  }
}

customElements.define('route-breadcrumb', RouteBreadcrumb);

declare global {
  interface HTMLElementTagNameMap {
    'route-breadcrumb': RouteBreadcrumb;
  }
}
