import { createSignal, type Signal, type Unsubscribe } from './signal';
import { ROUTES } from '../core/configs/routes';
import type {
  MatchedRoute,
  NavigateOptions,
  RouteAccess,
  RouteConfig,
} from '../core/types/router';
import type { UserRole } from '../core/api/types';

export type { MatchedRoute, NavigateOptions, RouteAccess, RouteConfig };

export function normalizePath(path: string): string {
  const bare = path.split('?')[0] || '/';
  const withSlash = bare.startsWith('/') ? bare : `/${bare}`;
  return withSlash.length > 1 ? withSlash.replace(/\/+$/, '') : withSlash;
}

function splitPath(path: string): string[] {
  return normalizePath(path).split('/').filter(Boolean);
}

function parseLocation(path: string): { pathname: string; search: string } {
  const index = path.indexOf('?');
  const rawPath = index === -1 ? path : path.slice(0, index);
  const rawSearch = index === -1 ? '' : path.slice(index);
  return { pathname: normalizePath(rawPath), search: rawSearch };
}

/** Join a child pattern to its parent pattern. '' or '/' keeps the parent pattern. */
export function resolvePattern(parentPattern: string, childPath: string): string {
  const clean = childPath.replace(/^\/+|\/+$/g, '');
  if (clean === '') return normalizePath(parentPattern || '/');

  const parent = normalizePath(parentPattern || '/');
  return normalizePath(parent === '/' ? `/${clean}` : `${parent}/${clean}`);
}

function walk(
  routes: RouteConfig[],
  segments: string[],
  offset: number,
  parentPattern: string,
  parentParams: Record<string, string>,
  parentAccess: RouteAccess,
  parentRoles: UserRole[] | undefined,
): MatchedRoute[] | null {
  const parentOffset = splitPath(parentPattern).length;

  for (const route of routes) {
    const pattern = resolvePattern(parentPattern, route.path);
    const newSegments = splitPath(pattern).slice(parentOffset);

    if (offset + newSegments.length > segments.length) continue;

    const params: Record<string, string> = { ...parentParams };
    let matched = true;

    for (let index = 0; index < newSegments.length; index++) {
      const patternSegment = newSegments[index];
      const actual = segments[offset + index];

      if (patternSegment.startsWith(':')) {
        params[patternSegment.slice(1)] = decodeURIComponent(actual);
      } else if (patternSegment !== actual) {
        matched = false;
        break;
      }
    }

    if (!matched) continue;

    const consumed = offset + newSegments.length;
    const access = route.access ?? parentAccess;
    const roles = route.roles ?? parentRoles;
    const current: MatchedRoute = {
      route,
      params,
      pattern,
      path: `/${segments.slice(0, consumed).join('/')}`,
      access,
      roles,
    };

    const children = route.children ?? [];

    if (consumed === segments.length) {
      // Index child (path '' or '/') renders at the same URL as its parent.
      const indexChildren = children.filter(
        (child) => child.path === '' || child.path === '/',
      );

      if (indexChildren.length > 0) {
        const indexChain = walk(
          indexChildren,
          segments,
          consumed,
          pattern,
          params,
          access,
          roles,
        );
        if (indexChain) return [current, ...indexChain];
      }

      return [current];
    }

    if (children.length > 0) {
      const childChain = walk(children, segments, consumed, pattern, params, access, roles);
      if (childChain) return [current, ...childChain];
    }
  }

  return null;
}

/** Match a path (optionally with query string) against a route tree. */
export function matchRoutes(path: string, routes: RouteConfig[] = ROUTES): MatchedRoute[] | null {
  const { pathname } = parseLocation(path);
  return walk(routes, splitPath(pathname), 0, '', {}, 'private', undefined);
}

/** Resolve the redirect of the leaf route. Returns the target path, or null. */
export function resolveRedirect(chain: MatchedRoute[]): string | null {
  const leaf = chain[chain.length - 1];
  const redirect = leaf?.route.redirect;
  if (!redirect) return null;

  const target = redirect.startsWith('/')
    ? normalizePath(redirect)
    : resolvePattern(chain[chain.length - 2]?.pattern ?? '', redirect);

  return buildPath(target, leaf.params);
}

/** Fill ':param' segments of a pattern with real values. */
export function buildPath(
  pattern: string,
  params: Record<string, string | number> = {},
): string {
  const filled = splitPath(pattern).map((segment) =>
    segment.startsWith(':')
      ? encodeURIComponent(String(params[segment.slice(1)] ?? ''))
      : segment,
  );
  return `/${filled.join('/')}`;
}

/** Build a path with an optional query object, skipping empty values. */
export function buildUrl(
  pathname: string,
  query: Record<string, string | number | boolean | null | undefined> = {},
): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue;
    params.set(key, String(value));
  }
  const text = params.toString();
  return `${normalizePath(pathname)}${text ? `?${text}` : ''}`;
}

const initialLocation =
  typeof window !== 'undefined'
    ? parseLocation(`${window.location.pathname}${window.location.search}`)
    : { pathname: '/', search: '' };

const pathSignal: Signal<string> = createSignal(initialLocation.pathname);
const searchSignal: Signal<string> = createSignal(initialLocation.search);

export const currentPath: Signal<string> = pathSignal;
/** Query string of the current URL, including the leading '?'. Empty when absent. */
export const currentSearch: Signal<string> = searchSignal;

if (typeof window !== 'undefined') {
  window.addEventListener('popstate', () => {
    const { pathname, search } = parseLocation(
      `${window.location.pathname}${window.location.search}`,
    );
    pathSignal.set(pathname);
    searchSignal.set(search);
  });
}

export function navigate(path: string, options: NavigateOptions = {}): void {
  const { pathname, search } = parseLocation(path);
  const currentPathname = normalizePath(window.location.pathname);
  const currentSearchValue = window.location.search || '';

  if (currentPathname === pathname && currentSearchValue === search) return;

  const target = `${pathname}${search}`;
  if (options.replace) {
    window.history.replaceState(null, '', target);
  } else {
    window.history.pushState(null, '', target);
  }

  pathSignal.set(pathname);
  searchSignal.set(search);
}

export function subscribePath(subscriber: (path: string) => void): Unsubscribe {
  return pathSignal.subscribe(subscriber);
}

export function subscribeSearch(subscriber: (search: string) => void): Unsubscribe {
  return searchSignal.subscribe(subscriber);
}

export function getSearchParam(name: string, search: string = searchSignal.get()): string | null {
  return new URLSearchParams(search).get(name);
}
