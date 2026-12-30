import { LitElement, html, nothing } from 'lit';
import bars3Outline from 'heroicons/24/outline/bars-3.svg?raw';
import buildingOfficeOutline from 'heroicons/24/outline/building-office.svg?raw';
import chevronDownOutline from 'heroicons/24/outline/chevron-down.svg?raw';
import collapseOutline from 'heroicons/24/outline/chevron-double-left.svg?raw';
import expandOutline from 'heroicons/24/outline/chevron-double-right.svg?raw';
import moonOutline from 'heroicons/24/outline/moon.svg?raw';
import sunOutline from 'heroicons/24/outline/sun.svg?raw';
import xMarkOutline from 'heroicons/24/outline/x-mark.svg?raw';
import '../../../components/layouts/app-router/breadcrumb';
import '../../../components/layouts/app-router/outlet';
import '../../../components/ui/icons/index';
import { getNavigation } from '../../../shared/core/api/general';
import type { MenuItem } from '../../../shared/core/api/types';
import { auth, type AuthState } from '../../../shared/context/auth';
import { currentPath, navigate } from '../../../shared/context/router';
import type { Unsubscribe } from '../../../shared/context/signal';
import { getTheme, isLightTheme, toggleLightMode } from '../../../shared/core/configs/theme';
import { BRAND_NAME, PANEL_LABEL } from './constants';
import { isNavActive, navIconForRoute, roleLabel, userFullName } from './methods';

export class PrivateLayout extends LitElement {
  static properties = {
    path: { state: true },
    collapsed: { state: true },
    menuOpen: { state: true },
    sidebarOpen: { state: true },
    light: { state: true },
    navItems: { state: true },
    navLoading: { state: true },
    navError: { state: true },
    userName: { state: true },
    email: { state: true },
    roleText: { state: true },
    companyName: { state: true },
    showCompany: { state: true },
    canSwitchCompany: { state: true },
  };

  path = '';
  collapsed = false;
  menuOpen = false;
  sidebarOpen = false;
  light = false;
  navItems: MenuItem[] = [];
  navLoading = true;
  navError = '';
  userName = '';
  email = '';
  roleText = '';
  companyName = '';
  showCompany = false;
  canSwitchCompany = false;

  #unsubscribe?: Unsubscribe;
  #unsubscribePath?: Unsubscribe;

  // Render in light DOM so Tailwind classes and theme tokens apply.
  protected createRenderRoot(): HTMLElement {
    return this;
  }

  connectedCallback() {
    super.connectedCallback();
    this.path = currentPath.get();
    this.light = isLightTheme(getTheme());
    this.#applyAuth(auth.get());
    this.#unsubscribe = auth.subscribe((state) => this.#applyAuth(state));
    this.#unsubscribePath = currentPath.subscribe((path) => {
      this.path = path;
      this.sidebarOpen = false;
    });
    document.addEventListener('click', this.#onDocumentClick);
    document.addEventListener('keydown', this.#onDocumentKeydown);
    void this.#loadNavigation();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.#unsubscribe?.();
    this.#unsubscribe = undefined;
    this.#unsubscribePath?.();
    this.#unsubscribePath = undefined;
    document.removeEventListener('click', this.#onDocumentClick);
    document.removeEventListener('keydown', this.#onDocumentKeydown);
  }

  #applyAuth(state: AuthState) {
    const user = state.user;
    this.userName = userFullName(user);
    this.email = user?.email ?? '';
    this.roleText = roleLabel(user?.Rol);
    this.showCompany = Boolean(user && user.Rol !== 'admin');
    this.companyName = state.company?.name ?? '';
    this.canSwitchCompany = Boolean(
      user && user.Rol !== 'admin' && state.companies.length > 1,
    );
  }

  async #loadNavigation() {
    this.navLoading = true;
    this.navError = '';
    try {
      this.navItems = await getNavigation();
    } catch (error) {
      this.navItems = [];
      this.navError =
        error instanceof Error ? error.message : 'No se pudo cargar el menú.';
    } finally {
      this.navLoading = false;
    }
  }

  #toggleSidebar = () => {
    this.collapsed = !this.collapsed;
  };

  #openSidebar = () => {
    this.menuOpen = false;
    this.sidebarOpen = true;
  };

  #closeSidebar = () => {
    this.sidebarOpen = false;
  };

  #toggleMenu = () => {
    this.menuOpen = !this.menuOpen;
  };

  #toggleLight = () => {
    this.light = isLightTheme(toggleLightMode());
  };

  #onDocumentClick = (event: MouseEvent) => {
    if (!this.menuOpen) return;
    const menu = this.querySelector('#user-menu');
    if (menu && event.target instanceof Node && menu.contains(event.target)) return;
    this.menuOpen = false;
  };

  #onDocumentKeydown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape') return;
    this.menuOpen = false;
    this.sidebarOpen = false;
  };

  #changeCompany = () => {
    this.menuOpen = false;
    this.sidebarOpen = false;
    navigate('/select-company');
  };

  #signOut = () => {
    this.menuOpen = false;
    this.sidebarOpen = false;
    auth.signOut();
    navigate('/login');
  };

  #renderNavLink(item: MenuItem, child = false) {
    const active = isNavActive(this.path, item.route);
    const linkState = active
      ? 'border-accent bg-base text-fg'
      : 'border-transparent text-muted hover:bg-base hover:text-fg';
    const labelClass = this.collapsed ? 'md:hidden' : '';
    const linkClass = this.collapsed ? 'md:justify-center' : '';

    return html`
      <a
        href=${item.route}
        aria-current=${active ? 'page' : nothing}
        title=${item.name}
        class="flex items-center gap-3 border-l-2 px-2 py-2 text-sm ${child
          ? 'pl-5'
          : ''} ${linkState} ${linkClass}"
        @click=${this.#closeSidebar}
      >
        <ui-icon .svg=${navIconForRoute(item.route)} size="sm"></ui-icon>
        <span class=${labelClass}>${item.name}</span>
      </a>
    `;
  }

  protected render() {
    const collapseLabel = this.collapsed ? 'Expandir menú' : 'Colapsar menú';
    const labelClass = this.collapsed ? 'md:hidden' : '';

    return html`
      <div class="flex h-dvh overflow-hidden bg-base">
        ${this.sidebarOpen
          ? html`<div
              class="fixed inset-0 z-30 bg-black/60 md:hidden"
              aria-hidden="true"
              @click=${this.#closeSidebar}
            ></div>`
          : nothing}

        <aside
          id="sidebar"
          class="${this.sidebarOpen
            ? 'flex'
            : 'hidden'} fixed inset-y-0 left-0 z-40 min-h-0 w-60 shrink-0 flex-col border-r border-line bg-surface shadow-xl md:static md:z-auto md:flex md:shadow-none ${this
            .collapsed
            ? 'md:w-14'
            : 'md:w-60'}"
        >
          <div
            class="flex shrink-0 items-center border-b border-line px-3 py-3 ${this.collapsed
              ? 'justify-between md:justify-center'
              : 'justify-between'}"
          >
            <span class="px-1 text-sm font-bold text-fg ${labelClass}">${BRAND_NAME}</span>
            <button
              type="button"
              class="hidden h-8 w-8 shrink-0 items-center justify-center border border-line text-muted hover:text-fg md:flex"
              aria-label=${collapseLabel}
              aria-expanded=${!this.collapsed}
              title=${collapseLabel}
              @click=${this.#toggleSidebar}
            >
              <ui-icon .svg=${this.collapsed ? expandOutline : collapseOutline} size="sm"></ui-icon>
            </button>
            <button
              type="button"
              class="flex h-8 w-8 shrink-0 items-center justify-center border border-line text-muted hover:text-fg md:hidden"
              aria-label="Cerrar menú"
              title="Cerrar menú"
              @click=${this.#closeSidebar}
            >
              <ui-icon .svg=${xMarkOutline} size="sm"></ui-icon>
            </button>
          </div>

          <nav class="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto p-2" aria-label="Principal">
            ${this.navLoading
              ? html`<p class="px-2 py-2 text-xs text-muted ${labelClass}">Cargando menú…</p>`
              : nothing}
            ${this.navError
              ? html`
                  <div class="px-2 py-2 text-xs">
                    <p class="text-accent" role="alert">${this.navError}</p>
                    <button
                      type="button"
                      class="btn mt-2 text-xs"
                      @click=${() => void this.#loadNavigation()}
                    >
                      Reintentar
                    </button>
                  </div>
                `
              : nothing}
            ${!this.navLoading && !this.navError && this.navItems.length === 0
              ? html`<p class="px-2 py-2 text-xs text-muted ${labelClass}">
                  Sin opciones disponibles.
                </p>`
              : nothing}
            ${this.navItems.map(
              (item) => html`
                ${this.#renderNavLink(item)}
                ${(item.children ?? []).map((child) => this.#renderNavLink(child, true))}
              `,
            )}
          </nav>
        </aside>

        <div class="flex min-h-0 min-w-0 flex-1 flex-col">
          <header class="flex shrink-0 items-center justify-between gap-4 border-b border-line bg-surface px-4 py-3 md:px-6">
            <div class="flex min-w-0 items-center gap-2 md:hidden">
              <button
                type="button"
                class="flex h-8 w-8 shrink-0 items-center justify-center border border-line text-muted hover:text-fg"
                aria-label="Abrir menú"
                aria-expanded=${this.sidebarOpen}
                aria-controls="sidebar"
                title="Abrir menú"
                @click=${this.#openSidebar}
              >
                <ui-icon .svg=${bars3Outline} size="sm"></ui-icon>
              </button>
              <span class="truncate text-sm font-bold text-fg">${BRAND_NAME}</span>
            </div>
            <span class="hidden min-w-0 items-center gap-2 text-sm text-muted md:inline-flex">
              <span>${PANEL_LABEL}</span>
              ${this.showCompany
                ? html`<span class="truncate text-fg" title=${this.companyName}>
                    · ${this.companyName || 'Sin empresa'}
                  </span>`
                : nothing}
            </span>

            <div class="flex items-center gap-2">
              <button
                type="button"
                class="flex h-8 w-8 shrink-0 items-center justify-center border border-line text-muted hover:text-fg"
                aria-label=${this.light ? 'Activar modo oscuro' : 'Activar modo claro'}
                aria-pressed=${this.light}
                title=${this.light ? 'Modo oscuro' : 'Modo claro'}
                @click=${this.#toggleLight}
              >
                <ui-icon .svg=${this.light ? moonOutline : sunOutline} size="sm"></ui-icon>
              </button>

              <div id="user-menu" class="relative">
                <button
                  type="button"
                  class="btn flex items-center gap-2 text-sm"
                  aria-haspopup="menu"
                  aria-expanded=${this.menuOpen}
                  @click=${this.#toggleMenu}
                >
                  <span class="max-w-[12rem] truncate">${this.userName}</span>
                  <ui-icon .svg=${chevronDownOutline} size="sm"></ui-icon>
                </button>

                ${this.menuOpen
                  ? html`
                      <div class="absolute right-0 top-full z-10 mt-1 w-64 border border-line bg-surface" role="menu">
                        <div class="space-y-1 border-b border-line px-3 py-2">
                          <p class="truncate text-sm font-bold text-fg" title=${this.userName}>
                            ${this.userName}
                          </p>
                          <p class="truncate text-xs text-muted" title=${this.email}>${this.email}</p>
                          <p class="text-xs text-muted">${this.roleText}</p>
                          ${this.showCompany
                            ? html`<p class="text-xs text-muted">
                                Empresa:
                                <span class="text-fg">${this.companyName || 'Sin seleccionar'}</span>
                              </p>`
                            : nothing}
                        </div>
                        ${this.canSwitchCompany
                          ? html`
                              <button
                                type="button"
                                role="menuitem"
                                class="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-fg hover:bg-base"
                                @click=${this.#changeCompany}
                              >
                                <ui-icon .svg=${buildingOfficeOutline} size="sm"></ui-icon>
                                Cambiar empresa
                              </button>
                            `
                          : nothing}
                        <button
                          type="button"
                          role="menuitem"
                          class="block w-full px-3 py-2 text-left text-sm text-fg hover:bg-base"
                          @click=${this.#signOut}
                        >
                          Cerrar sesión
                        </button>
                      </div>
                    `
                  : nothing}
              </div>
            </div>
          </header>

          <main class="min-h-0 flex-1 overflow-y-auto px-4 py-8 md:px-8">
            <route-breadcrumb></route-breadcrumb>
            <router-outlet></router-outlet>
          </main>
        </div>
      </div>
    `;
  }
}

customElements.define('private-layout', PrivateLayout);

declare global {
  interface HTMLElementTagNameMap {
    'private-layout': PrivateLayout;
  }
}
