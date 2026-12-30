import { LitElement, html, nothing } from 'lit';
import { listMenu, listMenuPermissions } from '../../../shared/core/api/administrador';
import type { MenuItem, MenuPermission } from '../../../shared/core/api/types';
import { describeApiError } from '../../../shared/methods/api-error';
import { NAVIGATION_MESSAGES, ROLE_COLUMN_LABELS } from './constants';
import {
  MATRIX_ROLES,
  buildMenuTree,
  buildPermissionMatrix,
  flattenTree,
} from './methods';

export class NavigationPage extends LitElement {
  static properties = {
    menuItems: { state: true },
    permissions: { state: true },
    loading: { state: true },
    error: { state: true },
  };

  menuItems: MenuItem[] = [];
  permissions: MenuPermission[] = [];
  loading = true;
  error = '';

  // Render in light DOM so Tailwind classes and theme tokens apply.
  protected createRenderRoot(): HTMLElement {
    return this;
  }

  connectedCallback() {
    super.connectedCallback();
    void this.#load();
  }

  async #load() {
    this.loading = true;
    this.error = '';
    try {
      const [menu, permissions] = await Promise.all([listMenu(), listMenuPermissions()]);
      this.menuItems = menu;
      this.permissions = permissions;
    } catch (error) {
      this.error = describeApiError(error, NAVIGATION_MESSAGES.loadError);
    } finally {
      this.loading = false;
    }
  }

  protected render() {
    const treeRows = flattenTree(buildMenuTree(this.menuItems));
    const matrix = buildPermissionMatrix(this.menuItems, this.permissions);

    return html`
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 class="text-2xl font-bold text-fg">Navegación y permisos</h1>
          <p class="mt-2 text-muted">Menú del sistema y permisos activos por rol (solo lectura).</p>
        </div>
        <button type="button" class="btn text-sm" @click=${() => void this.#load()}>
          Actualizar
        </button>
      </div>

      ${this.loading
        ? html`<p class="mt-6 text-sm text-muted" role="status">Cargando navegación…</p>`
        : nothing}
      ${this.error
        ? html`<p class="mt-6 text-sm text-accent" role="alert">${this.error}</p>`
        : nothing}

      ${!this.loading && !this.error
        ? html`
            <section class="mt-6 border border-line bg-surface p-4">
              <h2 class="text-sm font-bold text-fg">Menú</h2>
              ${treeRows.length === 0
                ? html`<p class="mt-2 text-sm text-muted">No hay elementos de menú.</p>`
                : html`
                    <ul class="mt-3 space-y-1">
                      ${treeRows.map(
                        ({ menu, depth }) => html`
                          <li
                            class="flex flex-wrap items-center gap-2 py-1 text-sm"
                            style=${`padding-left: ${depth * 1.25}rem`}
                          >
                            <span class="font-bold text-fg">${menu.name}</span>
                            <code class="text-xs text-muted">${menu.route}</code>
                            <span
                              class="border px-1.5 py-0.5 text-xs ${menu.active
                                ? 'border-accent text-accent'
                                : 'border-line text-muted'}"
                            >
                              ${menu.active ? 'Activo' : 'Inactivo'}
                            </span>
                          </li>
                        `,
                      )}
                    </ul>
                  `}
            </section>

            <section class="mt-6 border border-line bg-surface p-4">
              <h2 class="text-sm font-bold text-fg">Permisos por rol</h2>
              <div class="mt-3 overflow-x-auto">
                <table class="w-full text-left text-sm">
                  <thead>
                    <tr class="border-b border-line text-xs text-muted">
                      <th class="px-2 py-2 font-normal">Menú</th>
                      <th class="px-2 py-2 font-normal">Ruta</th>
                      ${MATRIX_ROLES.map(
                        (role) => html`
                          <th
                            class="px-2 py-2 text-center font-normal ${role === 'Administrador'
                              ? 'bg-base text-fg'
                              : ''}"
                          >
                            ${ROLE_COLUMN_LABELS[role] ?? role}
                          </th>
                        `,
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    ${matrix.map(
                      (row) => html`
                        <tr class="border-b border-line last:border-b-0">
                          <td class="whitespace-nowrap px-2 py-2 text-fg">
                            <span style=${`padding-left: ${row.depth * 1.25}rem`}>
                              ${row.menu.name}
                            </span>
                          </td>
                          <td class="whitespace-nowrap px-2 py-2 text-xs text-muted">
                            ${row.menu.route}
                          </td>
                          ${MATRIX_ROLES.map(
                            (role) => html`
                              <td
                                class="px-2 py-2 text-center ${role === 'Administrador' ? 'bg-base' : ''}"
                              >
                                ${row.permissions[role]
                                  ? html`<span aria-label="Permitido" title="Permitido">✓</span>`
                                  : html`<span class="text-muted" aria-label="Sin permiso" title="Sin permiso">—</span>`}
                              </td>
                            `,
                          )}
                        </tr>
                      `,
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          `
        : nothing}
    `;
  }
}

customElements.define('navigation-page', NavigationPage);

declare global {
  interface HTMLElementTagNameMap {
    'navigation-page': NavigationPage;
  }
}
