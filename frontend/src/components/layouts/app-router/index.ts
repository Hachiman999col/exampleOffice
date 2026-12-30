import { auth, homePathForRole } from '../../../shared/context/auth';
import {
  currentPath,
  matchRoutes,
  navigate,
  resolveRedirect,
} from '../../../shared/context/router';
import { ROUTES } from '../../../shared/core/configs/routes';
import type { MatchedRoute, RouteConfig } from '../../../shared/core/types/router';
import type { Unsubscribe } from '../../../shared/context/signal';
import './outlet';

type RouteElement = HTMLElement & {
  routeParams: Record<string, string>;
  routePath: string;
};

interface MountedRoute {
  path: string;
  tag: string;
  element: RouteElement;
}

interface TaggedRoute {
  entry: MatchedRoute;
  tag: string;
}

export class AppRouter extends HTMLElement {
  /** Route table. Defaults to the config in shared/core/configs/routes.ts. */
  routes: RouteConfig[] = ROUTES;

  #unsubscribePath?: Unsubscribe;
  #unsubscribeAuth?: Unsubscribe;
  #token = 0;
  #mounted: MountedRoute[] = [];

  connectedCallback() {
    document.addEventListener('click', this.#onDocumentClick);
    this.#unsubscribePath = currentPath.subscribe(() => {
      void this.#resolve();
    });
    this.#unsubscribeAuth = auth.subscribe(() => {
      void this.#resolve();
    });
    void auth.restore();
    void this.#resolve();
  }

  disconnectedCallback() {
    document.removeEventListener('click', this.#onDocumentClick);
    this.#unsubscribePath?.();
    this.#unsubscribeAuth?.();
  }

  async #resolve(): Promise<void> {
    const token = ++this.#token;
    const state = auth.get();
    const chain = matchRoutes(currentPath.get(), this.routes);

    if (state.status === 'loading') {
      if (this.#mounted.length === 0) this.#renderMessage('', 'Cargando…');
      return;
    }

    if (!chain) {
      this.#mounted = [];
      this.#renderMessage('404', 'La página no existe.', { href: '/', label: 'Ir al inicio' });
      return;
    }

    const leaf = chain[chain.length - 1];

    if (chain.some((entry) => entry.access === 'private')) {
      if (!state.authenticated || !state.user) {
        navigate('/login', { replace: true });
        return;
      }

      const requiredRoles = leaf.roles;
      if (requiredRoles && !requiredRoles.includes(state.user.Rol)) {
        navigate(homePathForRole(state.user.Rol), { replace: true });
        return;
      }

      const isSelectCompany = leaf.pattern === '/select-company';
      const needsCompany =
        state.user.Rol !== 'admin' && !state.companyId;

      if (needsCompany && !isSelectCompany) {
        navigate('/select-company', { replace: true });
        return;
      }

      if (isSelectCompany && !needsCompany) {
        navigate(homePathForRole(state.user.Rol), { replace: true });
        return;
      }

      if (leaf.pattern === '/') {
        navigate(homePathForRole(state.user.Rol), { replace: true });
        return;
      }
    }

    const redirect = resolveRedirect(chain);
    if (redirect) {
      navigate(redirect, { replace: true });
      return;
    }

    if (
      leaf.route.redirectIfAuthenticated &&
      state.authenticated &&
      state.user &&
      !chain.some((entry) => entry.access === 'private')
    ) {
      navigate(leaf.route.redirectIfAuthenticated, { replace: true });
      return;
    }

    const targets: TaggedRoute[] = chain.flatMap((entry) =>
      entry.route.tag ? [{ entry, tag: entry.route.tag }] : [],
    );

    // Keep the mounted ancestors that did not change (for example, the private
    // layout when moving between its child pages) and replace only the rest.
    let shared = 0;
    while (
      shared < this.#mounted.length &&
      shared < targets.length &&
      this.#mounted[shared].tag === targets[shared].tag &&
      this.#mounted[shared].path === targets[shared].entry.path &&
      this.#mounted[shared].element.isConnected
    ) {
      shared += 1;
    }

    if (shared === this.#mounted.length && shared === targets.length) return;

    if (this.#mounted.length === 0) this.#renderMessage('', 'Cargando…');

    try {
      for (const entry of chain) {
        if (!entry.route.load) continue;
        await entry.route.load();
        if (token !== this.#token) return;
      }

      if (token !== this.#token) return;
      await this.#mountChain(targets, shared, token);
    } catch (error) {
      if (token !== this.#token) return;
      console.error(`No se pudo cargar la ruta ${leaf.pattern}`, error);
      this.#mounted = [];
      this.#renderMessage('Error', 'No se pudo cargar la página.');
    }
  }

  async #mountChain(targets: TaggedRoute[], shared: number, token: number): Promise<void> {
    const newTargets = targets.slice(shared);
    this.#mounted.length = shared;

    let container: HTMLElement | null =
      shared === 0
        ? this
        : (this.#mounted[shared - 1]?.element.querySelector<HTMLElement>('router-outlet') ?? null);

    if (newTargets.length === 0) {
      container?.replaceChildren();
      this.#scrollToTop();
      return;
    }

    for (const { entry, tag } of newTargets) {
      if (!container) {
        console.warn(`No se montó <${tag}>: falta <router-outlet> en la ruta padre.`);
        return;
      }

      const element = document.createElement(tag) as RouteElement;
      element.routeParams = { ...entry.params };
      element.routePath = entry.path;
      element.classList.add('route-enter');
      container.replaceChildren(element);
      this.#mounted.push({ path: entry.path, tag, element });

      // Lit renders on a microtask; wait for the parent to paint its router-outlet.
      await (element as RouteElement & { updateComplete?: Promise<unknown> }).updateComplete;
      if (token !== this.#token) return;

      container = element.querySelector<HTMLElement>('router-outlet');
    }

    this.#scrollToTop();
  }

  #scrollToTop(): void {
    const leaf = this.#mounted[this.#mounted.length - 1]?.element;
    const main = leaf?.closest<HTMLElement>('main');
    if (main) {
      main.scrollTop = 0;
    } else {
      window.scrollTo(0, 0);
    }
  }

  #renderMessage(
    title: string,
    detail?: string,
    link?: { href: string; label: string },
  ): void {
    const wrapper = document.createElement('main');
    wrapper.className = 'mx-auto w-full max-w-[48rem] px-6 py-10';

    if (title) {
      const heading = document.createElement('h1');
      heading.className = 'text-2xl font-bold text-fg';
      heading.textContent = title;
      wrapper.append(heading);
    }

    if (detail) {
      const paragraph = document.createElement('p');
      paragraph.className = 'mt-2 text-muted';
      paragraph.textContent = detail;
      wrapper.append(paragraph);
    }

    if (link) {
      const anchor = document.createElement('a');
      anchor.className = 'mt-4 inline-block text-accent underline';
      anchor.href = link.href;
      anchor.textContent = link.label;
      wrapper.append(anchor);
    }

    this.replaceChildren(wrapper);
  }

  #onDocumentClick = (event: MouseEvent) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    const target = event.target as Element | null;
    const anchor = target?.closest?.('a[href]');
    if (!(anchor instanceof HTMLAnchorElement)) return;

    const href = anchor.getAttribute('href');
    if (
      !href ||
      !href.startsWith('/') ||
      anchor.target === '_blank' ||
      anchor.hasAttribute('download')
    ) {
      return;
    }

    event.preventDefault();
    navigate(href);
  };
}

customElements.define('app-router', AppRouter);

declare global {
  interface HTMLElementTagNameMap {
    'app-router': AppRouter;
  }
}
